// The shipped app has no internet permission at all. While developing, the app has to fetch its
// code from the computer, so `npm run android` sets IKILIM_DEV and keeps it.
module.exports = ({ config }) => {
  if (process.env.IKILIM_DEV) {
    config.android.blockedPermissions = config.android.blockedPermissions.filter((p) => p !== 'android.permission.INTERNET');
  }
  return config;
};
