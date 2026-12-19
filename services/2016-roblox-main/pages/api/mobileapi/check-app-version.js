export default function handler(req, res) {
  res.status(200).json({
    Valid: true,
    Success: true,
    appVersion: 'AppAndroidV2.214.64227',
  });
}
