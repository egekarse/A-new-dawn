// The store build ships without the internet permission, because the game never goes online.
// Development builds need it to reach Metro.
module.exports = ({ config }) => {
  if (process.env.IKIZ_RELEASE === '1') config.android.blockedPermissions.push('android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE');
  return config;
};
