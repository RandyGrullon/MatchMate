// La variante del iPhone para instalar con un Apple ID gratis (xtool; docs/movil.md › Instalar en el iPhone sin cuenta
// de pago). Cambia app.json EN EL LUGAR, así que solo corre en la copia de GitHub Actions (.github/workflows/ios-ipa.yml)
// antes de `expo prebuild`; nunca se sube lo que deja.
//
// Un Apple ID gratis no firma lo que pide la cuenta de desarrollador pagada, y una app que lo pide no se instala. Aquí se
// quitan esos permisos (las funciones siguen en la app, pero esas tres no sirven en esta variante):
// - «Iniciar sesión con Apple» (ios.usesAppleSignIn y el plugin expo-apple-authentication);
// - los enlaces universales de matchmate.grullonb.com (ios.associatedDomains): los links abren Safari;
// - los avisos con la app cerrada (el permiso aps-environment que pone el plugin expo-notifications).
// El widget (expo-widgets, con su app group) se queda: si el Apple ID no lo deja firmar, se quita con --sin-widget.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app.json');
const app = JSON.parse(fs.readFileSync(file, 'utf8'));
const expo = app.expo;
const noWidget = process.argv.includes('--sin-widget');

const pluginName = (p) => (Array.isArray(p) ? p[0] : p);
const drop = new Set(['expo-apple-authentication', 'expo-notifications', ...(noWidget ? ['expo-widgets'] : [])]);

delete expo.ios.associatedDomains;
delete expo.ios.usesAppleSignIn;
expo.plugins = expo.plugins.filter((p) => !drop.has(pluginName(p)));
// Expo vuelve a aplicar solos los plugins de los paquetes instalados: este quita sus permisos al final.
expo.plugins.push('./plugins/withoutPaidEntitlements');

fs.writeFileSync(file, `${JSON.stringify(app, null, 2)}\n`);
console.log(`Variante para Apple ID gratis: sin ${[...drop].join(', ')}, sin enlaces universales ni «Iniciar sesión con Apple».`);
