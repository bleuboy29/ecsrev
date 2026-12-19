export default function handler(req, res) {
  res.status(200).json({
    BaseUrl: 'syntax0ne.vercel.app',
    BaseMobileUrl: 'syntax0ne.vercel.app',
    EnableBreakpad: false,
    CleanupBreakpadDumps: false,
    WebViewURLOverride: '',
    UseWebURLOverride: false,
    CacheDirectory: '',
    FilesDirectory: '',
    NDKProfilerFrequency: 0,
    DeviceNotSupported: '',
    DeviceNotSupportedSkippable: false,
    RobloxCookiesTmpFile: '',
    IsInternalBuild: false,
    GooglePlayServicesAvailable: true,
    KeyValues: '',
    AppSettingsJson: {},
    GoogleAdTagUrl: '',
    FakeUserAgent: false,
    FakeUserAgentString: '',
    UserAgentSuffix: '',
  });
}
