export default function handler(req, res) {
  res.status(200).json({
    data: {
      UpgradeAction: 'None',
      DownloadUrl: 'https://syntax0ne.vercel.app/download',
    },
  });
}
