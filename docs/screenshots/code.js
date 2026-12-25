// The demo's newest sign-in code, from the local inbox.
const inbox = 'http://127.0.0.1:55324/api/v1';
const { ID } = json(http.get(`${inbox}/search?query=to:demo@example.test&limit=1`).body).messages[0];
output.code = json(http.get(`${inbox}/message/${ID}`).body).Text.match(/\b\d{6}\b/)[0];
