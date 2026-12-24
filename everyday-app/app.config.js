// Release builds cannot reach the internet at all. Development builds need it to load the app
// from your computer, so run those with KARIS_DEV=1.
module.exports = ({ config }) => {
  if (process.env.KARIS_DEV === '1')
    config.android.blockedPermissions = config.android.blockedPermissions.filter((p) => p !== 'android.permission.INTERNET' && !p.endsWith('SYSTEM_ALERT_WINDOW'));
  return config;
};
