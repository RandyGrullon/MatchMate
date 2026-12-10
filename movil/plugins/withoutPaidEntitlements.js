// Solo en la variante del iPhone para un Apple ID gratis (movil/scripts/ios-sideload.mjs la agrega a app.json en la copia
// de GitHub Actions): quita los permisos que firma solo una cuenta de desarrollador pagada. Hace falta además de sacar
// los plugins de la lista, porque Expo aplica solo los de expo-notifications y expo-apple-authentication cuando están
// instalados (y esos vuelven a poner los permisos). El app group del widget se queda.
const { withEntitlementsPlist } = require('expo/config-plugins');

const PAID = ['aps-environment', 'com.apple.developer.applesignin', 'com.apple.developer.associated-domains'];

module.exports = function withoutPaidEntitlements(config) {
  return withEntitlementsPlist(config, (c) => {
    for (const key of PAID) delete c.modResults[key];
    return c;
  });
};
