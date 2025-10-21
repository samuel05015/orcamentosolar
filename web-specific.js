// Configurações específicas para web
import { Platform } from 'react-native';

export const isWeb = Platform.OS === 'web';

// Ajustes para elementos específicos da web
export const adaptToWeb = (style) => {
  if (!isWeb) return style;
  
  return {
    ...style,
    // Adicione aqui quaisquer adaptações de estilo específicas para web
    cursor: 'pointer',
  };
};

// Helper para lidar com eventos web vs. nativos
export const webClickProps = (callback) => {
  if (!isWeb) return { onPress: callback };
  return {
    onClick: callback,
    onPress: callback,
  };
};