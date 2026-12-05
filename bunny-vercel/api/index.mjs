// Bunny Focus — server function for Vercel
//
// Routes (all under /api):
//   POST /api/study/start    turns on a boat.dev cloud computer and starts the study agent on it
//   GET  /api/study/status   reports progress; when done, returns the quiz and deletes the computer
//   POST /api/study/cancel   deletes the computer early
//   GET  /api/health         quick check used by the app's "Test connection" button
//   POST /api/web/search | /api/web/scrape | /api/web/answers   Context.dev passthrough
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   BOAT_API_KEY          required for the cloud computer   (boat api-key create bunny --preset ci)
//   APP_TOKEN             required; any long random password, also pasted into the app
//   CONTEXT_DEV_API_KEY   optional; without it Context.dev runs keyless (rate limited, no AI questions)
//   ALLOWED_ORIGIN        optional; comma-separated app addresses, e.g. "https://bunnyfocus.app, capacitor://localhost"
//
// The study agent's source is study-agent.mjs; it's embedded below (base64) so this is one file.

const AGENT_B64 = "Ly8gQnVubnkgRm9jdXMg4oCUIHN0dWR5IGFnZW50Ci8vIFJ1bnMgb24gYSBib2F0LmRldiBjbG91ZCBjb21wdXRlciB3aGlsZSB5b3UgZm9jdXMuIEl0IHVzZXMgQ29udGV4dC5kZXYgdG8gZmluZAovLyBhbmQgcmVhZCBzZXZlcmFsIHNvdXJjZXMgYWJvdXQgeW91ciB0b3BpYywgdGhlbiB3cml0ZXMgYSBxdWl6IGZvciB5b3VyIGJyZWFrLgovLwovLyBUaGUgc2VydmVyIGZ1bmN0aW9uIHN0YXJ0cyBpdCBsaWtlOiAgbm9kZSBzdHVkeS1hZ2VudC5tanMgPGJhc2U2NCBKU09OPgovLyAgIEpTT046IHsgdG9waWMsIHVybD8sIGN0eEtleT8sIG1heFNvdXJjZXM/IH0KLy8gT3V0cHV0IHByb3RvY29sIChvbmUgcGVyIGxpbmUgb24gc3Rkb3V0KToKLy8gICBTVEVQIDx0ZXh0PiAgICAgICAgcHJvZ3Jlc3Mgc2hvd24gb24gdGhlIHBob25lCi8vICAgUkVTVUxUIDxqc29uPiAgICAgIHRoZSBmaW5pc2hlZCBzdHVkeSBwYWNrIChsYXN0IGxpbmUpCi8vICAgRkFJTCA8dGV4dD4gICAgICAgIGNvdWxkIG5vdCBidWlsZCBhIHBhY2sKCmNvbnN0IEFQSSA9IHByb2Nlc3MuZW52LkNUWF9BUElfQkFTRSB8fCAiaHR0cHM6Ly9hcGkuY29udGV4dC5kZXYvdjEiOwoKY29uc3Qgc3RlcCA9ICh0KSA9PiBjb25zb2xlLmxvZygiU1RFUCAiICsgdCk7Cgphc3luYyBmdW5jdGlvbiBjdHgocGF0aCwgYm9keSwga2V5LCBtcyA9IDQ1MDAwKSB7CiAgY29uc3QgY3RsID0gbmV3IEFib3J0Q29udHJvbGxlcigpOwogIGNvbnN0IHRtID0gc2V0VGltZW91dCgoKSA9PiBjdGwuYWJvcnQoKSwgbXMpOwogIHRyeSB7CiAgICBjb25zdCBoZWFkZXJzID0geyAiQ29udGVudC1UeXBlIjogImFwcGxpY2F0aW9uL2pzb24iIH07CiAgICBpZiAoa2V5KSBoZWFkZXJzLkF1dGhvcml6YXRpb24gPSAiQmVhcmVyICIgKyBrZXk7CiAgICBjb25zdCByID0gYXdhaXQgZmV0Y2goQVBJICsgIi8iICsgcGF0aCwgeyBtZXRob2Q6ICJQT1NUIiwgaGVhZGVycywgYm9keTogSlNPTi5zdHJpbmdpZnkoYm9keSksIHNpZ25hbDogY3RsLnNpZ25hbCB9KTsKICAgIGNvbnN0IGogPSBhd2FpdCByLmpzb24oKS5jYXRjaCgoKSA9PiBudWxsKTsKICAgIGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKChqICYmIGoubWVzc2FnZSkgfHwgIkNvbnRleHQuZGV2ICIgKyBwYXRoICsgIiBhbnN3ZXJlZCAiICsgci5zdGF0dXMpOwogICAgcmV0dXJuIGo7CiAgfSBmaW5hbGx5IHsKICAgIGNsZWFyVGltZW91dCh0bSk7CiAgfQp9Cgpjb25zdCBob3N0ID0gKHUpID0+IHsgdHJ5IHsgcmV0dXJuIG5ldyBVUkwodSkuaG9zdG5hbWUucmVwbGFjZSgvXnd3d1wuLywgIiIpOyB9IGNhdGNoIHsgcmV0dXJuIHU7IH0gfTsKZnVuY3Rpb24gcmFua1VybCh1KSB7CiAgaWYgKC93aWtpcGVkaWFcLm9yZy8udGVzdCh1KSkgcmV0dXJuIDA7CiAgaWYgKC9cLmVkdVxifGtoYW5hY2FkZW15fGJyaXRhbm5pY2F8b3BlbnN0YXh8bGlicmV0ZXh0c3xuYXRpb25hbGdlb2dyYXBoaWN8YmJjXC5jb1wudWtcL2JpdGVzaXplfG5hc2FcLmdvdnxuaWhcLmdvdnxcLmdvdlxiLy50ZXN0KHUpKSByZXR1cm4gMTsKICBpZiAoL3lvdXR1YmV8cmVkZGl0fHF1b3JhfHRpa3Rva3xpbnN0YWdyYW18ZmFjZWJvb2t8cGludGVyZXN0fGFtYXpvbnx4XC5jb218dHdpdHRlci8udGVzdCh1KSkgcmV0dXJuIDk7CiAgcmV0dXJuIDU7Cn0KCi8qIC0tLS0tLS0tLS0gcXVpeiBleHRyYWN0aW9uIChzYW1lIHJ1bGVzIGFzIHRoZSBwaG9uZSdzIG9mZmxpbmUgbW9kZSkgLS0tLS0tLS0tLSAqLwpjb25zdCBzaHVmZmxlID0gKGEpID0+IHsgYSA9IFsuLi5hXTsgZm9yIChsZXQgaSA9IGEubGVuZ3RoIC0gMTsgaSA+IDA7IGktLSkgeyBjb25zdCBqID0gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogKGkgKyAxKSk7IFthW2ldLCBhW2pdXSA9IFthW2pdLCBhW2ldXTsgfSByZXR1cm4gYTsgfTsKY29uc3QgcmVFc2MgPSAocykgPT4gcy5yZXBsYWNlKC9bLiorP14ke30oKXxbXF1cXF0vZywgIlxcJCYiKTsKY29uc3Qgd29yZFJlID0gKHQsIGYgPSAiaSIpID0+IG5ldyBSZWdFeHAoIihefFteQS1aYS16MC05XSkoIiArIHJlRXNjKHQpICsgIikoPz1bXkEtWmEtejAtOV18JCkiLCBmKTsKY29uc3QgaGFzV29yZCA9IChzLCB0KSA9PiB3b3JkUmUodCkudGVzdChzKTsKZnVuY3Rpb24gc3RyaXAocykgewogIHJldHVybiBzLnJlcGxhY2UoLyFcW1teXF1dKlxdXChbXildKlwpL2csICIiKS5yZXBsYWNlKC9cWyhbXlxdXSspXF1cKFteKV0qXCkvZywgIiQxIikKICAgIC5yZXBsYWNlKC9cWyhcZCt8W2Etel18Y2l0YXRpb24gbmVlZGVkfGVkaXQpXF0vZ2ksICIiKS5yZXBsYWNlKC88W14+XSs+L2csICIgIikKICAgIC5yZXBsYWNlKC9bKmBdfChefFxzKV98Xyhcc3wkKS9nLCAiJDEkMiIpLnJlcGxhY2UoL1xzKy9nLCAiICIpLnRyaW0oKTsKfQpjb25zdCBTVE9QID0gL14oVGhlfEF8QW58SW58T258QXR8SXR8SXRzfFRoaXN8VGhlc2V8VGhvc2V8VGhleXxUaGVpcnxUaGVyZXxIb3dldmVyfEZvcnxXaGVufFdoaWxlfEFzfEJ5fEZyb218V2l0aHxEdXJpbmd8QWZ0ZXJ8QmVmb3JlfEFsdGhvdWdofFNvbWV8TWFueXxNb3N0fEFsc298QnV0fEFuZHxPcnxJZnxCZWNhdXNlfFNpbmNlfFN1Y2h8RWFjaHxCb3RofE9uZXxUd298VGhyZWV8V2V8WW91fEhlfFNoZXxIaXN8SGVyfE91cnxXaGF0fFdoaWNofFdob3xIb3d8V2h5fFdoZXJlfFRoZW58VGh1c3xPdGhlcnxBbGx8TW9yZXxOb3R8Tm98U2VlfFJldHJpZXZlZHxBcmNoaXZlZHxKYW51YXJ5fEZlYnJ1YXJ5fE1hcmNofEFwcmlsfE1heXxKdW5lfEp1bHl8QXVndXN0fFNlcHRlbWJlcnxPY3RvYmVyfE5vdmVtYmVyfERlY2VtYmVyKSQvOwpjb25zdCBCQURIRUFEID0gL14oc2VlIGFsc298cmVmZXJlbmNlc3xleHRlcm5hbCBsaW5rc3xmdXJ0aGVyIHJlYWRpbmd8bm90ZXN8Y29udGVudHN8b3ZlcnZpZXd8aW50cm9kdWN0aW9ufGJpYmxpb2dyYXBoeXxzb3VyY2VzfGNpdGF0aW9uc3xuYXZpZ2F0aW9ufGZvb3Rub3Rlc3x3b3JrcyBjaXRlZHxzdW1tYXJ5fHJlbGF0ZWR8c2hhcmV8Y29tbWVudHMpJC9pOwpjb25zdCBDT01NT04gPSAvXihiZWNhdXNlfGJldHdlZW58dGhyb3VnaHxob3dldmVyfGFub3RoZXJ8d2l0aG91dHxpbmNsdWRpbmd8aW1wb3J0YW50fGRpZmZlcmVudHxleGFtcGxlfHNldmVyYWx8dXN1YWxseXxjYWxsZWR8YmVjb21lfHdpdGhpbnxhcm91bmR8cGVvcGxlfG51bWJlcnxkdXJpbmd8cHJvY2Vzc3xzeXN0ZW18bGV2ZWxzfGFtb3VudHN8YWx3YXlzfHNvbWV0aGluZ3xhbHRob3VnaHx0aGVyZWZvcmV8d2hldGhlcnxyYXRoZXJ8c2hvdWxkfHdvdWxkfGNvdWxkfGJlZm9yZXxhZnRlcnxlaXRoZXJ8b3RoZXJzfHJlYWxseXx0aGluZ3N8dGhpbmd8Z2VuZXJhbHxjZXJ0YWlufHZhcmlvdXN8dG93YXJkfHRvd2FyZHN8aXRzZWxmfHRoZW1zZWx2ZXN8ZnVydGhlcnxkZXNjcmliZWR8Y29uc2lkZXJlZHxwcm9kdWNlZHx1c2VkfGtub3dufGZpcnN0fHNlY29uZHx0aGlyZCkkLzsKCmV4cG9ydCBmdW5jdGlvbiBleHRyYWN0UGFjayhyYXcsIHRvcGljKSB7CiAgY29uc3QgbGluZXMgPSByYXcuc3BsaXQoL1xuKy8pLCBoZWFkcyA9IFtdLCBib2xkcyA9IFtdLCBwYXJhcyA9IFtdOwogIGZvciAobGV0IEwgb2YgbGluZXMpIHsKICAgIEwgPSBMLnRyaW0oKTsgaWYgKCFMKSBjb250aW51ZTsKICAgIGNvbnN0IGggPSBMLm1hdGNoKC9eI3sxLDR9XHMrKC4rKS8pOyBpZiAoaCkgeyBoZWFkcy5wdXNoKHN0cmlwKGhbMV0pKTsgY29udGludWU7IH0KICAgIGlmICgvXlx8Ly50ZXN0KEwpIHx8IC9eWy0qX117Myx9JC8udGVzdChMKSkgY29udGludWU7CiAgICAoTC5tYXRjaCgvXCpcKihbXipdezMsNDB9KVwqXCovZykgfHwgW10pLmZvckVhY2goKGIpID0+IGJvbGRzLnB1c2goc3RyaXAoYikpKTsKICAgIHBhcmFzLnB1c2goc3RyaXAoTC5yZXBsYWNlKC9eWy0qK11ccyt8XlxkK1suKV1ccysvLCAiIikpKTsKICB9CiAgY29uc3QgdGV4dCA9IHBhcmFzLmZpbHRlcigocCkgPT4gcC5zcGxpdCgiICIpLmxlbmd0aCA+IDUpLmpvaW4oIiAiKTsKICBjb25zdCBzZW50cyA9ICh0ZXh0Lm1hdGNoKC9bXi4hP10rWy4hP10rKFxzfCQpL2cpIHx8IFtdKS5tYXAoKHMpID0+IHMudHJpbSgpKQogICAgLmZpbHRlcigocykgPT4gcy5sZW5ndGggPj0gNTAgJiYgcy5sZW5ndGggPD0gMjQwICYmIC9eW0EtWiIoXS8udGVzdChzKSAmJiAhL2h0dHBzPzp8d3d3XC58XHx8wql8Y29va2llfHN1YnNjcmliZXxzaWduIGlufGxvZyBpbnxjbGlja3xuZXdzbGV0dGVyfElTQk58ZG9pOnxSZXRyaWV2ZWR8XGJwcD9cLiBcZC9pLnRlc3QocykpOwogIGxldCB0ZXJtcyA9IFsuLi5ib2xkcywgLi4uaGVhZHNdLm1hcCgodCkgPT4gdC5yZXBsYWNlKC9bOi5dJC8sICIiKS50cmltKCkpOwogIGZvciAoY29uc3QgcyBvZiBzZW50cykgewogICAgY29uc3QgbSA9IHMubWF0Y2goL14oPzpUaGUgfEEgfEFuICk/KFtBLVphLXpdW0EtWmEtejAtOVwtJyBdezIsMzh9Pylccyg/OmlzfGFyZXxyZWZlcnMgdG98bWVhbnN8d2FzfHdlcmUpXHMvKTsKICAgIGlmIChtICYmIG1bMV0uc3BsaXQoIiAiKS5sZW5ndGggPD0gNCAmJiAhU1RPUC50ZXN0KG1bMV0uc3BsaXQoIiAiKVswXSkpIHRlcm1zLnB1c2gobVsxXSk7CiAgfQogIGNvbnN0IGNhcHMgPSB7fTsKICAodGV4dC5tYXRjaCgvXGJbQS1aXVthLXpdezIsfSg/OlxzKyg/Om9mXHMrKT9bQS1aXVthLXpdKyl7MCwyfVxiL2cpIHx8IFtdKS5mb3JFYWNoKChjKSA9PiB7IGlmICghU1RPUC50ZXN0KGMuc3BsaXQoIiAiKVswXSkpIGNhcHNbY10gPSAoY2Fwc1tjXSB8fCAwKSArIDE7IH0pOwogIE9iamVjdC5lbnRyaWVzKGNhcHMpLmZpbHRlcigoWywgbl0pID0+IG4gPj0gMikuc29ydCgoYSwgYikgPT4gYlsxXSAtIGFbMV0pLnNsaWNlKDAsIDE2KS5mb3JFYWNoKChbY10pID0+IHRlcm1zLnB1c2goYykpOwogIGNvbnN0IGxjID0ge307CiAgKHRleHQudG9Mb3dlckNhc2UoKS5tYXRjaCgvXGJbYS16XVthLXotXXs1LH1cYi9nKSB8fCBbXSkuZm9yRWFjaCgodykgPT4geyBsY1t3XSA9IChsY1t3XSB8fCAwKSArIDE7IH0pOwogIE9iamVjdC5lbnRyaWVzKGxjKS5maWx0ZXIoKFt3LCBuXSkgPT4gbiA+PSAzICYmICFDT01NT04udGVzdCh3KSkuc29ydCgoYSwgYikgPT4gYlsxXSAtIGFbMV0pLnNsaWNlKDAsIDEyKS5mb3JFYWNoKChbd10pID0+IHRlcm1zLnB1c2godykpOwogIGNvbnN0IHNlZW4gPSBuZXcgU2V0KCk7CiAgdGVybXMgPSB0ZXJtcy5maWx0ZXIoKHQpID0+IHsKICAgIGlmICghdCB8fCB0Lmxlbmd0aCA8IDMgfHwgdC5sZW5ndGggPiA0MCB8fCB0LnNwbGl0KCIgIikubGVuZ3RoID4gNCB8fCBCQURIRUFELnRlc3QodCkgfHwgU1RPUC50ZXN0KHQpKSByZXR1cm4gZmFsc2U7CiAgICBjb25zdCBrID0gdC50b0xvd2VyQ2FzZSgpLCB0cCA9IHRvcGljLnRvTG93ZXJDYXNlKCkucmVwbGFjZSgvXnRoZSAvLCAiIik7IGlmIChzZWVuLmhhcyhrKSB8fCBrID09PSB0cCB8fCBrLnJlcGxhY2UoL150aGUgLywgIiIpID09PSB0cCkgcmV0dXJuIGZhbHNlOwogICAgc2Vlbi5hZGQoayk7IHJldHVybiBzZW50cy5zb21lKChzKSA9PiBoYXNXb3JkKHMsIHQpKTsKICB9KTsKICBjb25zdCBzY29yZSA9IChzKSA9PiAoL1xiKGlzfGFyZXxyZWZlcnMgdG98bWVhbnN8Y2FsbGVkfGtub3duIGFzfGNvbnNpc3RzIG9mfHByb2R1Y2VzfGNhdXNlc3xjb252ZXJ0c3xvY2N1cnN8cmVzdWx0cyBpbnxkZWZpbmVkIGFzKVxiLy50ZXN0KHMpID8gMiA6IDApCiAgICArICgvXihJdHxUaGlzfFRoZXNlfFRoZXl8SGV8U2hlfFRoYXR8U3VjaHxJdHN8VGhlaXIpXGIvLnRlc3QocykgPyAtNCA6IDApICsgKHMubGVuZ3RoIDwgMTYwID8gMSA6IDApOwogIGNvbnN0IHJhbmtlZCA9IHNlbnRzLm1hcCgocykgPT4gKHsgcywgdjogc2NvcmUocykgfSkpLnNvcnQoKGEsIGIpID0+IGIudiAtIGEudik7CiAgY29uc3QgY2FyZHMgPSBbXSwgdXNlZEEgPSBuZXcgU2V0KCksIHVzZWRTID0gbmV3IFNldCgpOwogIGZvciAoY29uc3QgeyBzLCB2IH0gb2YgcmFua2VkKSB7CiAgICBpZiAoY2FyZHMubGVuZ3RoID49IDEwKSBicmVhazsgaWYgKHYgPCAwIHx8IHVzZWRTLmhhcyhzKSkgY29udGludWU7CiAgICBjb25zdCB0ID0gdGVybXMuZmlsdGVyKCh0KSA9PiBoYXNXb3JkKHMsIHQpICYmICF1c2VkQS5oYXModC50b0xvd2VyQ2FzZSgpKSkuc29ydCgoYSwgYikgPT4gYi5sZW5ndGggLSBhLmxlbmd0aClbMF07CiAgICBpZiAoIXQpIGNvbnRpbnVlOwogICAgY29uc3Qgb3RoZXJzID0gdGVybXMuZmlsdGVyKChvKSA9PiBvLnRvTG93ZXJDYXNlKCkgIT09IHQudG9Mb3dlckNhc2UoKSAmJiAhaGFzV29yZChzLCBvKSAmJiAhaGFzV29yZChvLCB0KSAmJiAhaGFzV29yZCh0LCBvKSk7CiAgICBpZiAob3RoZXJzLmxlbmd0aCA8IDMpIGNvbnRpbnVlOwogICAgY29uc3QgbmVhciA9IG90aGVycy5zb3J0KChhLCBiKSA9PiBNYXRoLmFicyhhLmxlbmd0aCAtIHQubGVuZ3RoKSAtIE1hdGguYWJzKGIubGVuZ3RoIC0gdC5sZW5ndGgpKS5zbGljZSgwLCA2KTsKICAgIGNhcmRzLnB1c2goeyBxOiBzLnJlcGxhY2UobmV3IFJlZ0V4cCh3b3JkUmUodCkuc291cmNlLCAiZ2kiKSwgIiQxX19fX18iKSwgYTogdCwgd3Jvbmc6IHNodWZmbGUobmVhcikuc2xpY2UoMCwgMykgfSk7CiAgICB1c2VkQS5hZGQodC50b0xvd2VyQ2FzZSgpKTsgdXNlZFMuYWRkKHMpOwogIH0KICBjb25zdCBmYWN0cyA9IHJhbmtlZC5maWx0ZXIoKHgpID0+IHgudiA+PSAxKS5zbGljZSgwLCA4KS5tYXAoKHgpID0+IHgucyk7CiAgcmV0dXJuIHsgdGVybXM6IHRlcm1zLnNsaWNlKDAsIDE0KSwgZmFjdHMsIGNhcmRzIH07Cn0KCi8qIC0tLS0tLS0tLS0gdGhlIGFnZW50IC0tLS0tLS0tLS0gKi8KZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJ1bihpbnB1dCkgewogIGNvbnN0IHRvcGljID0gU3RyaW5nKGlucHV0LnRvcGljIHx8ICIiKS50cmltKCkuc2xpY2UoMCwgODApOwogIGNvbnN0IGtleSA9IGlucHV0LmN0eEtleSB8fCAiIjsKICBjb25zdCBtYXhTb3VyY2VzID0gTWF0aC5taW4oTWF0aC5tYXgoK2lucHV0Lm1heFNvdXJjZXMgfHwgMywgMSksIDUpOwogIGlmICghdG9waWMgJiYgIWlucHV0LnVybCkgdGhyb3cgbmV3IEVycm9yKCJObyB0b3BpYyBnaXZlbiIpOwogIGNvbnN0IG5hbWUgPSB0b3BpYyB8fCBob3N0KGlucHV0LnVybCk7CgogIC8vIDEuIHBpY2sgc291cmNlcwogIGNvbnN0IHNvdXJjZXMgPSBbXTsKICBpZiAoaW5wdXQudXJsKSBzb3VyY2VzLnB1c2goeyB1cmw6IC9eaHR0cHM/OlwvXC8vaS50ZXN0KGlucHV0LnVybCkgPyBpbnB1dC51cmwgOiAiaHR0cHM6Ly8iICsgaW5wdXQudXJsLCB0aXRsZTogIiIgfSk7CiAgaWYgKHNvdXJjZXMubGVuZ3RoIDwgbWF4U291cmNlcyAmJiB0b3BpYykgewogICAgc3RlcChgU2VhcmNoaW5nIHRoZSB3ZWIgZm9yICIke25hbWV9ImApOwogICAgY29uc3QgcyA9IGF3YWl0IGN0eCgid2ViL3NlYXJjaCIsIHsgcXVlcnk6IGAke3RvcGljfSBleHBsYWluZWRgIH0sIGtleSk7CiAgICBjb25zdCByZXN1bHRzID0gKChzICYmIHMucmVzdWx0cykgfHwgW10pLmZpbHRlcigocikgPT4gciAmJiByLnVybCAmJiByYW5rVXJsKHIudXJsKSA8IDkpCiAgICAgIC5zb3J0KChhLCBiKSA9PiByYW5rVXJsKGEudXJsKSAtIHJhbmtVcmwoYi51cmwpKTsKICAgIGNvbnN0IGhvc3RzID0gbmV3IFNldChzb3VyY2VzLm1hcCgoeCkgPT4gaG9zdCh4LnVybCkpKTsKICAgIGZvciAoY29uc3QgciBvZiByZXN1bHRzKSB7CiAgICAgIGlmIChzb3VyY2VzLmxlbmd0aCA+PSBtYXhTb3VyY2VzKSBicmVhazsKICAgICAgaWYgKGhvc3RzLmhhcyhob3N0KHIudXJsKSkpIGNvbnRpbnVlOwogICAgICBob3N0cy5hZGQoaG9zdChyLnVybCkpOyBzb3VyY2VzLnB1c2goeyB1cmw6IHIudXJsLCB0aXRsZTogci50aXRsZSB8fCAiIiB9KTsKICAgIH0KICAgIHN0ZXAoYEZvdW5kICR7c291cmNlcy5sZW5ndGh9IGdvb2Qgc291cmNlJHtzb3VyY2VzLmxlbmd0aCA9PT0gMSA/ICIiIDogInMifWApOwogIH0KICBpZiAoIXNvdXJjZXMubGVuZ3RoKSB0aHJvdyBuZXcgRXJyb3IoIk5vIHVzYWJsZSBzb3VyY2VzIGZvdW5kIik7CgogIC8vIDIuIHJlYWQgdGhlbQogIGNvbnN0IHBhZ2VzID0gW107CiAgZm9yIChsZXQgaSA9IDA7IGkgPCBzb3VyY2VzLmxlbmd0aDsgaSsrKSB7CiAgICBjb25zdCBzcmMgPSBzb3VyY2VzW2ldOwogICAgc3RlcChgUmVhZGluZyAke2kgKyAxfSBvZiAke3NvdXJjZXMubGVuZ3RofTogJHtzcmMudGl0bGUgfHwgaG9zdChzcmMudXJsKX1gKTsKICAgIHRyeSB7CiAgICAgIGNvbnN0IHNjID0gYXdhaXQgY3R4KCJ3ZWIvc2NyYXBlIiwgeyB1cmw6IHNyYy51cmwsIGZvcm1hdHM6IHsgbWFya2Rvd246IHRydWUgfSwgc2hhcmVkUGFyYW1zOiB7IG1haW5Db250ZW50T25seTogdHJ1ZSB9IH0sIGtleSk7CiAgICAgIGNvbnN0IG1kID0gc2MgJiYgc2MubWFya2Rvd24gJiYgc2MubWFya2Rvd24uZGF0YTsKICAgICAgaWYgKCFzcmMudGl0bGUgJiYgc2MgJiYgc2MubWV0YWRhdGEgJiYgc2MubWV0YWRhdGEudGl0bGUpIHNyYy50aXRsZSA9IHNjLm1ldGFkYXRhLnRpdGxlOwogICAgICBpZiAobWQgJiYgbWQubGVuZ3RoID4gNDAwKSBwYWdlcy5wdXNoKHsgc3JjLCBtZCB9KTsKICAgIH0gY2F0Y2ggKGUpIHsKICAgICAgc3RlcChgU2tpcHBlZCAke2hvc3Qoc3JjLnVybCl9ICgke2UubWVzc2FnZX0pYCk7CiAgICB9CiAgfQogIGlmICghcGFnZXMubGVuZ3RoKSB0aHJvdyBuZXcgRXJyb3IoIkNvdWxkbid0IHJlYWQgYW55IG9mIHRoZSBzb3VyY2VzIik7CgogIC8vIDMuIHdyaXRlIHRoZSBxdWl6CiAgc3RlcCgiV3JpdGluZyBxdWl6IHF1ZXN0aW9ucyIpOwogIGxldCBjYXJkcyA9IFtdLCBmYWN0cyA9IFtdLCB0ZXJtcyA9IFtdLCB2aWEgPSAiQm9hdCArIENvbnRleHQuZGV2IjsKICBpZiAoa2V5KSB7CiAgICB0cnkgewogICAgICBjb25zdCBqID0gYXdhaXQgY3R4KCJ3ZWIvYW5zd2VycyIsIHsKICAgICAgICBtb2RlOiAiZmFzdCIsCiAgICAgICAgdGFzazogYFJlYWQgdGhlc2UgcGFnZXM6ICR7cGFnZXMubWFwKChwKSA9PiBwLnNyYy51cmwpLmpvaW4oIiwgIil9LiBDcmVhdGUgYSBzdHVkeSBwYWNrIGZvciBhIHN0dWRlbnQgc3R1ZHlpbmcgIiR7bmFtZX0iLiBHaXZlIDgga2V5IGZhY3RzIChvbmUgc2hvcnQgc2VudGVuY2UgZWFjaCksIDEwIGtleSB0ZXJtcywgYW5kIDggbXVsdGlwbGUtY2hvaWNlIHF1aXogcXVlc3Rpb25zIGJhc2VkIG9uIHRob3NlIHBhZ2VzLCBlYWNoIHdpdGggb25lIGNvcnJlY3QgYW5zd2VyIGFuZCAzIHBsYXVzaWJsZSB3cm9uZyBhbnN3ZXJzIG9mIHNpbWlsYXIgbGVuZ3RoLmAsCiAgICAgICAganNvbl9mb3JtYXQ6IHsgZmFjdHM6IFsiIl0sIHRlcm1zOiBbIiJdLCBxdWl6OiBbeyBxdWVzdGlvbjogIiIsIGFuc3dlcjogIiIsIHdyb25nOiBbIiIsICIiLCAiIl0gfV0gfSwKICAgICAgICB0aW1lb3V0T3B0czogeyBtaWxsaXNlY29uZHM6IDQwMDAwLCBiZWhhdmlvcjogInJldHVybi1wYXJ0aWFsIiB9LAogICAgICB9LCBrZXksIDYwMDAwKTsKICAgICAgY29uc3QgYyA9IGogJiYgai5qc29uX2NvbnRlbnQ7CiAgICAgIGlmIChjICYmIEFycmF5LmlzQXJyYXkoYy5xdWl6KSkgewogICAgICAgIGNhcmRzID0gYy5xdWl6LmZpbHRlcigocSkgPT4gcSAmJiBxLnF1ZXN0aW9uICYmIHEuYW5zd2VyICYmIEFycmF5LmlzQXJyYXkocS53cm9uZykgJiYgcS53cm9uZy5maWx0ZXIoQm9vbGVhbikubGVuZ3RoID49IDIpCiAgICAgICAgICAubWFwKChxKSA9PiAoeyBxOiBxLnF1ZXN0aW9uLCBhOiBxLmFuc3dlciwgd3Jvbmc6IHEud3JvbmcuZmlsdGVyKEJvb2xlYW4pLnNsaWNlKDAsIDMpIH0pKTsKICAgICAgICBmYWN0cyA9IChjLmZhY3RzIHx8IFtdKS5maWx0ZXIoQm9vbGVhbik7IHRlcm1zID0gKGMudGVybXMgfHwgW10pLmZpbHRlcihCb29sZWFuKTsKICAgICAgICBpZiAoY2FyZHMubGVuZ3RoID49IDMpIHZpYSA9ICJCb2F0ICsgQ29udGV4dC5kZXYgQW5zd2VycyI7CiAgICAgIH0KICAgIH0gY2F0Y2ggKGUpIHsKICAgICAgc3RlcCgiQUkgcXVlc3Rpb25zIHVuYXZhaWxhYmxlLCB3cml0aW5nIHRoZW0gZnJvbSB0aGUgcGFnZXMgaW5zdGVhZCIpOwogICAgfQogIH0KICBpZiAoY2FyZHMubGVuZ3RoIDwgMykgewogICAgY2FyZHMgPSBbXTsgZmFjdHMgPSBbXTsgdGVybXMgPSBbXTsKICAgIGNvbnN0IHNlZW5RID0gbmV3IFNldCgpLCBzZWVuVCA9IG5ldyBTZXQoKTsKICAgIGZvciAoY29uc3QgcCBvZiBwYWdlcykgewogICAgICBjb25zdCBlID0gZXh0cmFjdFBhY2socC5tZCwgbmFtZSk7CiAgICAgIGZvciAoY29uc3QgYyBvZiBlLmNhcmRzKSBpZiAoIXNlZW5RLmhhcyhjLmEudG9Mb3dlckNhc2UoKSkpIHsgc2VlblEuYWRkKGMuYS50b0xvd2VyQ2FzZSgpKTsgY2FyZHMucHVzaCh7IC4uLmMsIHNyYzogcC5zcmMudXJsIH0pOyB9CiAgICAgIGZvciAoY29uc3QgdCBvZiBlLnRlcm1zKSBpZiAoIXNlZW5ULmhhcyh0LnRvTG93ZXJDYXNlKCkpKSB7IHNlZW5ULmFkZCh0LnRvTG93ZXJDYXNlKCkpOyB0ZXJtcy5wdXNoKHQpOyB9CiAgICAgIGZhY3RzLnB1c2goLi4uZS5mYWN0cy5zbGljZSgwLCA0KSk7CiAgICB9CiAgfQogIGlmIChjYXJkcy5sZW5ndGggPCAzKSB0aHJvdyBuZXcgRXJyb3IoIk5vdCBlbm91Z2ggY2xlYXIgZmFjdHMgaW4gdGhvc2Ugc291cmNlcyBmb3IgYSBxdWl6Iik7CgogIHJldHVybiB7CiAgICB0b3BpYzogbmFtZSwgdmlhLAogICAgdGVybXM6IHRlcm1zLnNsaWNlKDAsIDE2KSwgZmFjdHM6IGZhY3RzLnNsaWNlKDAsIDEwKSwgY2FyZHM6IHNodWZmbGUoY2FyZHMpLnNsaWNlKDAsIDEyKSwKICAgIHNvdXJjZXM6IHBhZ2VzLm1hcCgocCkgPT4gKHsgdXJsOiBwLnNyYy51cmwsIHRpdGxlOiBwLnNyYy50aXRsZSB8fCBob3N0KHAuc3JjLnVybCkgfSkpLAogICAgZmluaXNoZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLAogIH07Cn0KCmNvbnN0IGlzTWFpbiA9IHByb2Nlc3MuYXJndlsxXSAmJiBpbXBvcnQubWV0YS51cmwuZW5kc1dpdGgocHJvY2Vzcy5hcmd2WzFdLnNwbGl0KCIvIikucG9wKCkpOwppZiAoaXNNYWluICYmIHByb2Nlc3MuYXJndlsyXSkgewogIChhc3luYyAoKSA9PiB7CiAgICB0cnkgewogICAgICBjb25zdCBpbnB1dCA9IEpTT04ucGFyc2UoQnVmZmVyLmZyb20ocHJvY2Vzcy5hcmd2WzJdLCAiYmFzZTY0IikudG9TdHJpbmcoInV0ZjgiKSk7CiAgICAgIGNvbnN0IHBhY2sgPSBhd2FpdCBydW4oaW5wdXQpOwogICAgICBjb25zb2xlLmxvZygiUkVTVUxUICIgKyBKU09OLnN0cmluZ2lmeShwYWNrKSk7CiAgICB9IGNhdGNoIChlKSB7CiAgICAgIGNvbnNvbGUubG9nKCJGQUlMICIgKyAoZSAmJiBlLm1lc3NhZ2UgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpKTsKICAgICAgcHJvY2Vzcy5leGl0Q29kZSA9IDE7CiAgICB9CiAgfSkoKTsKfQo=";
const BOAT = "https://boat.dev/api/v1";
const CTX = "https://api.context.dev/v1";
const TTL_SECONDS = 1200;          // safety net: the computer stops itself after 20 minutes
const BOOT_GIVE_UP_MS = 4 * 60e3;  // stop waiting for a computer that never becomes ready

const b64e = (s) => btoa(unescape(encodeURIComponent(s)));
const b64d = (s) => decodeURIComponent(escape(atob(s)));
const tokenOf = (o) => b64e(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromToken = (t) => JSON.parse(b64d(t.replace(/-/g, "+").replace(/_/g, "/")));

async function boat(env, method, path, body, extraHeaders = {}) {
  const r = await fetch(BOAT + path, {
    method,
    headers: { Authorization: `Bearer ${env.BOAT_API_KEY}`, "Content-Type": "application/json", ...extraHeaders },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const err = new Error((j && (j.message || j.error)) || `boat.dev answered ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return j;
}

async function launchAgent(env, sandboxId, job) {
  const input = b64e(JSON.stringify({ topic: job.t, url: job.u || "", ctxKey: env.CONTEXT_DEV_API_KEY || "", maxSources: 3 }));
  const command = `mkdir -p /tmp/bunny && echo ${AGENT_B64} | base64 -d > /tmp/bunny/agent.mjs && node /tmp/bunny/agent.mjs ${input}`;
  try {
    const j = await boat(env, "POST", `/sandboxes/${sandboxId}/commands`, { command, detached: true });
    return j.processId || null;
  } catch (e) {
    return null; // computer probably still booting; status calls will retry
  }
}

async function readOutput(env, sandboxId, processId) {
  let out = "", err = "", so = 0, se = 0, running = true, exitCode = null;
  for (let i = 0; i < 25; i++) {
    const j = await boat(env, "GET", `/sandboxes/${sandboxId}/commands/${processId}?stdoutOffset=${so}&stderrOffset=${se}`);
    out += j.stdout || ""; err += j.stderr || "";
    so = j.stdoutNextOffset ?? so; se = j.stderrNextOffset ?? se;
    running = !!j.running; exitCode = j.exitCode ?? null;
    if (!j.more) break;
  }
  return { out, err, running, exitCode };
}

const destroy = (env, id) =>
  boat(env, "DELETE", `/sandboxes/${id}`, null, { "X-Ascii-Confirm-Delete": id }).catch(() => {});

const core = {
  async fetch(request, env, ctx) {
    // ALLOWED_ORIGIN may list several addresses separated by commas,
    // e.g. "https://bunny-focus.netlify.app, capacitor://localhost" (the iPhone app's address).
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map((x) => x.trim()).filter(Boolean);
    const reqOrigin = request.headers.get("Origin") || "";
    const originOk = !allowed.length || allowed.includes(reqOrigin);
    const origin = !allowed.length ? "*" : originOk ? reqOrigin : allowed[0];
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Bunny-Token",
      "Vary": "Origin",
    };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!originOk) return json({ message: "Forbidden origin" }, 403);
    if (!env.APP_TOKEN || request.headers.get("X-Bunny-Token") !== env.APP_TOKEN) return json({ message: "Wrong or missing app token" }, 401);

    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/+|\/+$/g, "");

    try {
      /* ---- start a study job ---- */
      if (path === "study/start" && request.method === "POST") {
        if (!env.BOAT_API_KEY) return json({ message: "BOAT_API_KEY is not set on the server" }, 500);
        const body = await request.json().catch(() => ({}));
        const t = String(body.topic || "").trim().slice(0, 80);
        const u = String(body.url || "").trim().slice(0, 500);
        if (!t && !u) return json({ message: "Send a topic or a url" }, 400);
        const created = await boat(env, "POST", "/sandboxes", { ttlSeconds: TTL_SECONDS });
        const s = created && created.sandbox && created.sandbox.id;
        if (!s) return json({ message: "boat.dev did not return a computer id" }, 502);
        const job = { s, t, u, at: Date.now(), p: null };
        job.p = await launchAgent(env, s, job);
        return json({ job: tokenOf(job), state: job.p ? "running" : "booting", step: job.p ? "Getting ready to read" : "Booting up" });
      }

      /* ---- check a study job ---- */
      if (path === "study/status" && request.method === "GET") {
        let job = null;
        try { job = fromToken(url.searchParams.get("job") || ""); } catch (e) { job = null; }
        if (!job || !job.s) return json({ message: "Bad job token" }, 400);
        if (!job.p) {
          job.p = await launchAgent(env, job.s, job);
          if (!job.p) {
            if (Date.now() - job.at > BOOT_GIVE_UP_MS) { ctx.waitUntil(destroy(env, job.s)); return json({ state: "error", message: "The cloud computer never became ready" }); }
            return json({ job: tokenOf(job), state: "booting", step: "Booting up" });
          }
          return json({ job: tokenOf(job), state: "running", step: "Getting ready to read" });
        }
        const o = await readOutput(env, job.s, job.p);
        const lines = o.out.split("\n").map((l) => l.trim()).filter(Boolean);
        const steps = lines.filter((l) => l.startsWith("STEP ")).map((l) => l.slice(5));
        const res = lines.find((l) => l.startsWith("RESULT "));
        const fail = lines.find((l) => l.startsWith("FAIL "));
        if (res) {
          ctx.waitUntil(destroy(env, job.s));
          return json({ state: "done", steps, pack: JSON.parse(res.slice(7)) });
        }
        if (fail || (!o.running && o.exitCode !== null)) {
          ctx.waitUntil(destroy(env, job.s));
          const tail = (o.err.trim().split("\n").pop() || "").slice(0, 200);
          return json({ state: "error", steps, message: fail ? fail.slice(5) : `The study agent stopped (${tail || "exit " + o.exitCode})` });
        }
        return json({ job: tokenOf(job), state: "running", steps, step: steps[steps.length - 1] || "Getting ready to read" });
      }

      /* ---- cancel ---- */
      if (path === "study/cancel" && request.method === "POST") {
        let job = null;
        try { job = fromToken(url.searchParams.get("job") || ""); } catch (e) { job = null; }
        if (job && job.s) ctx.waitUntil(destroy(env, job.s));
        return json({ state: "cancelled", ok: true });
      }

      /* ---- health check (used by the app's Test connection button) ---- */
      if (path === "health") return json({ ok: true, boat: !!env.BOAT_API_KEY, contextDev: !!env.CONTEXT_DEV_API_KEY });

      /* ---- Context.dev passthrough ---- */
      if (["web/search", "web/scrape", "web/answers"].includes(path) && request.method === "POST") {
        const body = await request.text();
        if (body.length > 20000) return json({ message: "Request too large" }, 413);
        const headers = { "Content-Type": "application/json" };
        if (env.CONTEXT_DEV_API_KEY) headers.Authorization = `Bearer ${env.CONTEXT_DEV_API_KEY}`;
        const up = await fetch(`${CTX}/${path}`, { method: "POST", headers, body });
        return new Response(up.body, { status: up.status, headers: { ...cors, "Content-Type": "application/json" } });
      }

      return json({ message: "Not found" }, 404);
    } catch (e) {
      return json({ state: "error", message: e.message || String(e) }, e.status && e.status < 500 ? 400 : 502);
    }
  },
};


// ---- Vercel adapter: vercel.json rewrites /api/<anything> here as /api?route=<anything> ----
export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const route = (incoming.searchParams.get("route") ?? incoming.pathname.replace(/^\/api\/?/, "")).replace(/^\/+|\/+$/g, "");
    const target = new URL("https://bunny.local/" + route);
    incoming.searchParams.forEach((v, k) => { if (k !== "route") target.searchParams.set(k, v); });
    const forwarded = new Request(target, {
      method: request.method,
      headers: request.headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.text(),
    });
    const pending = [];
    const response = await core.fetch(forwarded, process.env, { waitUntil: (p) => pending.push(p) });
    await Promise.allSettled(pending); // finish deleting the cloud computer before the function ends
    return response;
  },
};
