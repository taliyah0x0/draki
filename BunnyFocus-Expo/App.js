import { useEffect, useRef, useCallback } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import webapp from './assets/webapp';

// Study server address and token come from .env (not committed to git). See .env.example.
const html = webapp
  .replace('__BUNNY_SERVER_URL__', process.env.EXPO_PUBLIC_BUNNY_SERVER_URL || '')
  .replace('__BUNNY_TOKEN__', process.env.EXPO_PUBLIC_BUNNY_TOKEN || '');

// The page runs at this address, so its saved progress (localStorage) stays put between launches.
// If you use the boat.dev worker with ALLOWED_ORIGIN, add this address to it (or leave ALLOWED_ORIGIN empty).
const BASE_URL = 'https://bunnyfocus.app/';

// Your ESP32 robot dog (robot/quadruped_wifi). It walks while the bunny is scary and stops when it calms down.
// The phone must be on the same Wi-Fi as the robot. You don't need to edit anything here: the app looks for
// the robot at these addresses, remembers the one that answers, and you can type an IP in the robot button
// on the home screen. (Android phones often can't open robodog.local, so the IP matters there.)
const ROBOT_GUESSES = ['http://robodog.local', 'http://192.168.4.1'];
let robotBase = ''; // the address that last answered
let robotMissAt = 0; // when we last failed to find it

const normalize = (a) => {
  a = String(a || '').trim().replace(/\/+$/, '');
  if (!a) return '';
  return /^https?:\/\//i.test(a) ? a : 'http://' + a;
};

async function robotGet(base, path, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(base + path, { signal: ctl.signal, cache: 'no-store' });
    const text = await r.text();
    try { return JSON.parse(text); } catch { return {}; }
  } finally {
    clearTimeout(timer);
  }
}

// Find the robot: the address you typed (or the last one that worked), then the usual guesses.
async function findRobot(addr) {
  const tries = [...new Set([normalize(addr), robotBase, ...ROBOT_GUESSES].filter(Boolean))];
  for (const base of tries) {
    try {
      const st = await robotGet(base, '/status', 2500);
      // Prefer the plain IP: it's faster than .local and works on Android too.
      robotBase = st.ip && st.ip !== '0.0.0.0' ? 'http://' + st.ip : base;
      return { ok: true, url: robotBase, walking: !!st.walking };
    } catch {}
  }
  robotBase = '';
  robotMissAt = Date.now();
  return { ok: false, error: normalize(addr)
    ? `No answer from ${normalize(addr).replace('http://', '')}. Check the robot is on and on the same Wi-Fi.`
    : "Can't find the robot. Type the IP from the Serial Monitor above." };
}

let robotQueue = Promise.resolve();
function tellRobot(msg, reply) {
  // One request at a time, so a quick walk→stop always arrives in order.
  robotQueue = robotQueue.then(async () => {
    if (msg.action === 'ping') { reply({ type: 'robotStatus', ...(await findRobot(msg.addr)) }); return; }
    if (!robotBase) {
      // Not found a moment ago: don't stall every scare on another 7-second search.
      if (Date.now() - robotMissAt < 20000) return;
      const found = await findRobot(msg.addr);
      if (!found.ok) { reply({ type: 'robotStatus', ...found }); return; }
    }
    const path = msg.action === 'walk' ? '/walk' : '/stop';
    try {
      await robotGet(robotBase, path, 2500);
      reply({ type: 'robotStatus', ok: true, url: robotBase, walking: msg.action === 'walk' });
    } catch (e) {
      // Lost it (new IP, robot rebooted): search once and retry.
      const found = await findRobot(msg.addr);
      if (found.ok) {
        try { await robotGet(robotBase, path, 2500); } catch {}
      }
      reply({ type: 'robotStatus', ...found });
    }
  }).catch(() => {});
}

export default function App() {
  useKeepAwake(); // keep the screen on so the bunny stays visible
  const web = useRef(null);

  // Send an event into the page (handled by window.__bunnyNative in web/index.html).
  const send = useCallback((msg) => {
    web.current?.injectJavaScript(`window.__bunnyNative && window.__bunnyNative(${JSON.stringify(msg)}); true;`);
  }, []);

  // Landscape, like a little desk toy.
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  // Leaving the app during a study session counts as getting caught.
  useEffect(() => {
    let previous = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (previous === 'active' && next !== 'active') send({ type: 'left' });
      if (previous !== 'active' && next === 'active') send({ type: 'returned' });
      previous = next;
    });
    return () => sub.remove();
  }, [send]);

  // Messages from the page: vibration when the bunny catches you.
  const onMessage = useCallback((event) => {
    let msg;
    try { msg = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (msg.type === 'robot') {
      tellRobot(msg, send);
      return;
    }
    if (msg.type === 'haptic') {
      if (msg.kind === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    }
  }, [send]);

  // Source links (quiz sources, history) open in the phone's browser.
  const onShouldStartLoadWithRequest = useCallback((req) => {
    const url = req.url || '';
    if (url.startsWith(BASE_URL) || url === 'about:blank' || url.startsWith('data:')) return true;
    if (/^(https?|mailto|tel):/i.test(url)) {
      Linking.openURL(url).catch(() => {});
      return false;
    }
    return true;
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <WebView
        ref={web}
        style={styles.web}
        source={{ html, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onContentProcessDidTerminate={() => web.current?.reload()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffbaff' },
  web: { flex: 1, backgroundColor: '#ffbaff' },
});
