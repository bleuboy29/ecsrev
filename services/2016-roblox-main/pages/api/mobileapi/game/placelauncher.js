export default function handler(req, res) {
  res.status(200).json({
    jobId: null,
    status: 2,
    joinScriptUrl: 'https://syntax0ne.vercel.app/Game/Join.ashx',
    authenticationUrl: 'https://syntax0ne.vercel.app/Login/Negotiate.ashx',
    authenticationTicket: 'ticket',
    message: null
  });
}
