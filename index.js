/**
 * @format
 */

import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';
import {registerBackgroundNotificationOpens} from './src/services/notificationOpens';

registerBackgroundNotificationOpens();

AppRegistry.registerComponent(appName, () => App);
