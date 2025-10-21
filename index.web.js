import { AppRegistry } from 'react-native';
import { Platform } from 'react-native';
import App from './App';

// Registrar o componente principal para web
AppRegistry.registerComponent('main', () => App);

// Apenas executar no ambiente web
if (Platform.OS === 'web') {
  const rootTag = document.getElementById('root') || document.getElementById('main');
  AppRegistry.runApplication('main', { rootTag });
}