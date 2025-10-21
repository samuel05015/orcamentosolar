import React, { useState, useRef, useEffect } from "react";
import { View, Text, TextInput, ScrollView, Image, TouchableOpacity, StyleSheet, Alert, Dimensions, Animated, Platform } from "react-native";
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';

// Componente de erro para capturar problemas de renderização
class ErrorFallback extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20}}>
          <Text style={{fontSize: 22, fontWeight: 'bold', color: 'red', marginBottom: 10}}>
            Ocorreu um erro na renderização
          </Text>
          <Text style={{fontSize: 16, marginBottom: 20, textAlign: 'center'}}>
            {this.state.error?.message || "Erro desconhecido"}
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ hasError: false })}
            style={{backgroundColor: '#4A90E2', padding: 12, borderRadius: 8}}
          >
            <Text style={{color: 'white', fontWeight: 'bold'}}>Tentar Novamente</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

// Função principal do aplicativo encapsulada em um tratador de erros
function SolarQuoteApp() {
  console.log("SolarQuoteApp is rendering");
  
  const [monthlyConsumptions, setMonthlyConsumptions] = useState(Array(13).fill(""));
  const [panelPower, setPanelPower] = useState("");
  const [numPanels, setNumPanels] = useState("");
  const [extraConsumption, setExtraConsumption] = useState("0");
  const [directConsumption, setDirectConsumption] = useState("");
  const [quote, setQuote] = useState(null);
  const [totalConsumption, setTotalConsumption] = useState(null);
  const [calculationMode, setCalculationMode] = useState('monthly'); // 'monthly', 'panels', 'direct'
  const [errors, setErrors] = useState({});
  const [calculationHistory, setCalculationHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [savedScenarios, setSavedScenarios] = useState([]);
  const [supplierComparison, setSupplierComparison] = useState(null);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);
  
  // Animações
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const resultAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    // Animação de entrada da tela
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      })
    ]).start();
  }, []);
  
  useEffect(() => {
    if (quote !== null) {
      // Animação dos resultados
      Animated.spring(resultAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else {
      resultAnim.setValue(0);
    }
  }, [quote]);

  const validateInputs = () => {
    const newErrors = {};
    const power = Number(panelPower);
    
    if (!panelPower || isNaN(power) || power <= 0) {
      newErrors.panelPower = "Potência da placa é obrigatória";
    }
    
    if (calculationMode === 'monthly') {
      const validConsumptions = monthlyConsumptions.map(Number).filter(n => !isNaN(n) && n > 0);
      if (validConsumptions.length !== 13) {
        newErrors.monthly = "Preencha todos os 13 meses";
      }
    } else if (calculationMode === 'panels') {
      const panels = Number(numPanels);
      if (!numPanels || isNaN(panels) || panels <= 0) {
        newErrors.numPanels = "Número de placas é obrigatório";
      }
    } else if (calculationMode === 'direct') {
      const direct = Number(directConsumption);
      if (!directConsumption || isNaN(direct) || direct <= 0) {
        newErrors.directConsumption = "Consumo direto é obrigatório";
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const calculateQuote = () => {
    if (!validateInputs()) {
      Alert.alert("Erro", "Por favor, corrija os campos destacados.");
      return;
    }
    
    const power = Number(panelPower);
    const panels = Number(numPanels);
    const extra = Number(extraConsumption);
    const direct = Number(directConsumption);
    
    const multiplier = power === 610 ? 78 : 75;
    
    let systemSize, consumption;
    
    if (calculationMode === 'direct') {
      systemSize = (direct / multiplier) * power / 1000;
      consumption = direct;
    } else if (calculationMode === 'panels') {
      systemSize = (power * panels) / 1000;
      consumption = systemSize * multiplier;
    } else {
      const validConsumptions = monthlyConsumptions.map(Number);
      consumption = (validConsumptions.reduce((a, b) => a + b, 0) / 12) + extra;
      systemSize = (consumption / multiplier) * power / 1000;
    }
    
    // Animação antes de mostrar resultado
    Animated.sequence([
      Animated.timing(resultAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(100)
    ]).start(() => {
      setQuote(systemSize.toFixed(3));
      setTotalConsumption(consumption.toFixed(2));
      
      // Adicionar ao histórico
      const newCalculation = {
        id: Date.now(),
        date: new Date().toLocaleDateString('pt-BR'),
        mode: calculationMode,
        panelPower: power,
        systemSize: systemSize.toFixed(3),
        consumption: consumption.toFixed(2),
        co2Saved: (consumption * 12 * 0.0817).toFixed(1),
        ...(calculationMode === 'panels' && { numPanels: panels }),
        ...(calculationMode === 'direct' && { directConsumption: direct }),
        ...(calculationMode === 'monthly' && { extraConsumption: extra })
      };
      
      setCalculationHistory(prev => [newCalculation, ...prev.slice(0, 9)]); // Manter apenas os 10 últimos
    });
  };

  const clearForm = () => {
    setMonthlyConsumptions(Array(13).fill(""));
    setPanelPower("");
    setNumPanels("");
    setExtraConsumption("0");
    setDirectConsumption("");
    setQuote(null);
    setTotalConsumption(null);
    setErrors({});
  };
  
  const saveScenario = () => {
    if (!quote) {
      Alert.alert("Erro", "Faça um cálculo antes de salvar o cenário.");
      return;
    }
    
    const scenarioName = `Cenário ${savedScenarios.length + 1}`;
    const newScenario = {
      id: Date.now(),
      name: scenarioName,
      mode: calculationMode,
      panelPower: Number(panelPower),
      systemSize: quote,
      consumption: totalConsumption,
      ...(calculationMode === 'panels' && { numPanels: Number(numPanels) }),
      ...(calculationMode === 'direct' && { directConsumption: Number(directConsumption) }),
      ...(calculationMode === 'monthly' && { extraConsumption: Number(extraConsumption) })
    };
    
    setSavedScenarios(prev => [...prev, newScenario]);
    Alert.alert("Sucesso", `Cenário salvo como "${scenarioName}"`);
  };
  
  const loadScenario = (scenario) => {
    setCalculationMode(scenario.mode);
    setPanelPower(scenario.panelPower.toString());
    
    if (scenario.mode === 'panels') {
      setNumPanels(scenario.numPanels.toString());
      setDirectConsumption("");
      setMonthlyConsumptions(Array(13).fill(""));
    } else if (scenario.mode === 'direct') {
      setDirectConsumption(scenario.directConsumption.toString());
      setNumPanels("");
      setMonthlyConsumptions(Array(13).fill(""));
    } else {
      setExtraConsumption(scenario.extraConsumption.toString());
      setNumPanels("");
      setDirectConsumption("");
    }
    
    Alert.alert("Sucesso", `Cenário "${scenario.name}" carregado`);
  };
  
  const deleteScenario = (scenarioId) => {
    setSavedScenarios(prev => prev.filter(s => s.id !== scenarioId));
  };
  
  // Base de dados de fornecedores com IA
  const suppliersDatabase = [
    {
      id: 1,
      name: 'Portal Solar',
      location: 'São Paulo, SP',
      rating: 4.8,
      specialties: ['Residencial', 'Comercial', 'Industrial'],
      priceRange: 'R$ 2,80 - R$ 3,20/Wp',
      brands: ['Jinko Solar', 'Canadian Solar', 'Trina Solar'],
      deliveryTime: '15-20 dias',
      warranty: '25 anos painéis, 10 anos inversores',
      contact: 'contato@portalsolar.com.br',
      website: 'https://www.portalsolar.com.br'
    },
    {
      id: 2,
      name: 'Solmais Distribuidora',
      location: 'Nacional',
      rating: 4.7,
      specialties: ['Distribuição', 'Atacado', 'Varejo'],
      priceRange: 'R$ 2,70 - R$ 3,10/Wp',
      brands: ['Jinko Solar', 'JA Solar', 'LONGi'],
      deliveryTime: '10-15 dias',
      warranty: '25 anos painéis, 12 anos inversores',
      contact: 'vendas@solmais.com.br',
      website: 'https://solmais.com.br'
    },
    {
      id: 3,
      name: 'Aldo Solar',
      location: 'Curitiba, PR',
      rating: 4.6,
      specialties: ['Residencial', 'Comercial'],
      priceRange: 'R$ 2,90 - R$ 3,30/Wp',
      brands: ['Jinko Solar', 'Canadian Solar'],
      deliveryTime: '12-18 dias',
      warranty: '25 anos painéis, 10 anos inversores',
      contact: 'contato@aldo.com.br',
      website: 'https://www.aldo.com.br'
    },
    {
      id: 4,
      name: 'EDP Solar',
      location: 'Nacional',
      rating: 4.5,
      specialties: ['Residencial', 'Instalação Completa'],
      priceRange: 'R$ 3,00 - R$ 3,50/Wp',
      brands: ['Painéis Premium', 'Microinversores'],
      deliveryTime: '20-25 dias',
      warranty: '25 anos painéis, 8 anos instalação',
      contact: 'solar@edp.pt',
      website: 'https://www.edp.pt'
    },
    {
      id: 5,
      name: 'Solar Tech Brasil',
      location: 'Belo Horizonte, MG',
      rating: 4.4,
      specialties: ['Industrial', 'Grandes Projetos'],
      priceRange: 'R$ 2,60 - R$ 3,00/Wp',
      brands: ['Trina Solar', 'JA Solar', 'First Solar'],
      deliveryTime: '25-30 dias',
      warranty: '25 anos painéis, 15 anos inversores',
      contact: 'projetos@solartechbrasil.com.br',
      website: 'https://www.solartechbrasil.com.br'
    }
  ];
  
  const findBestSuppliers = async () => {
    if (!quote) {
      Alert.alert('Atenção', 'Primeiro calcule o sistema para comparar fornecedores!');
      return;
    }
    
    setLoadingSuppliers(true);
    
    // Simular busca com IA (em produção, seria uma API real)
    setTimeout(() => {
      const systemPower = parseFloat(quote);
      const estimatedCost = systemPower * 1000; // Estimativa em watts
      
      // Algoritmo de IA para ranquear fornecedores
      const rankedSuppliers = suppliersDatabase.map(supplier => {
        // Extrair preço médio
        const priceMatch = supplier.priceRange.match(/R\$ ([\d,]+) - R\$ ([\d,]+)/);
        const minPrice = parseFloat(priceMatch[1].replace(',', '.'));
        const maxPrice = parseFloat(priceMatch[2].replace(',', '.'));
        const avgPrice = (minPrice + maxPrice) / 2;
        
        // Calcular custo total estimado
        const totalCost = estimatedCost * avgPrice;
        
        // Score baseado em preço, rating e tempo de entrega
        const priceScore = (4 - avgPrice) * 25; // Menor preço = maior score
        const ratingScore = supplier.rating * 20;
        const deliveryScore = supplier.deliveryTime.includes('10-15') ? 15 : 
                            supplier.deliveryTime.includes('15-20') ? 10 : 5;
        
        const totalScore = priceScore + ratingScore + deliveryScore;
        
        return {
          ...supplier,
          avgPrice,
          totalCost,
          score: totalScore,
          savings: totalCost < estimatedCost * 3.0 ? 
            `Economia de R$ ${((estimatedCost * 3.0) - totalCost).toFixed(0)}` : 
            'Preço competitivo'
        };
      }).sort((a, b) => b.score - a.score);
      
      setSupplierComparison({
        systemPower,
        estimatedCost,
        suppliers: rankedSuppliers,
        searchDate: new Date().toLocaleDateString('pt-BR'),
        recommendation: rankedSuppliers[0]
      });
      
      setLoadingSuppliers(false);
      setShowSupplierModal(true);
    }, 2000);
  };
  
  const HistoryModal = () => {
    const modalAnim = useRef(new Animated.Value(0)).current;
    
    useEffect(() => {
      if (showHistory) {
        Animated.timing(modalAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    }, [showHistory]);
    
    const closeModal = () => {
      Animated.timing(modalAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setShowHistory(false));
    };
    
    return showHistory ? (
      <Animated.View style={[styles.modalOverlay, {
        opacity: modalAnim,
      }]}>
        <Animated.View style={[styles.modalContent, {
          transform: [{
            scale: modalAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.8, 1]
            })
          }]
        }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Histórico de Cálculos</Text>
            <TouchableOpacity onPress={closeModal}>
              <Ionicons name="close" size={24} color="#64748B" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalScroll}>
            {calculationHistory.length === 0 ? (
              <Text style={styles.emptyText}>Nenhum cálculo realizado ainda</Text>
            ) : (
              calculationHistory.map((calc) => (
                <View key={calc.id} style={styles.historyItem}>
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyDate}>{calc.date}</Text>
                    <Text style={styles.historyMode}>{calc.mode === 'monthly' ? 'Mensal' : calc.mode === 'panels' ? 'Placas' : 'Direto'}</Text>
                  </View>
                  <Text style={styles.historyDetail}>Sistema: {calc.systemSize} kWp</Text>
                  <Text style={styles.historyDetail}>Consumo: {calc.consumption} kWh/mês</Text>
                  <Text style={styles.historyDetail}>CO₂ evitado: {calc.co2Saved} kg/ano</Text>
                </View>
              ))
            )}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    ) : null;
  };
  
  const ScenariosModal = () => (
    showHistory && savedScenarios.length > 0 && (
      <View style={styles.scenarioSection}>
        <Text style={styles.scenarioTitle}>Cenários Salvos</Text>
        {savedScenarios.map((scenario) => (
          <View key={scenario.id} style={styles.scenarioItem}>
            <View style={styles.scenarioInfo}>
              <Text style={styles.scenarioName}>{scenario.name}</Text>
              <Text style={styles.scenarioDetails}>{scenario.systemSize} kWp • {scenario.consumption} kWh</Text>
            </View>
            <View style={styles.scenarioActions}>
              <TouchableOpacity onPress={() => loadScenario(scenario)} style={styles.scenarioButton}>
                <Ionicons name="download" size={16} color="#4A90E2" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => deleteScenario(scenario.id)} style={styles.scenarioButton}>
                <Ionicons name="trash" size={16} color="#FF6B6B" />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
    )
  );
  
  const SupplierModal = () => {
    const modalAnim = useRef(new Animated.Value(0)).current;
    
    useEffect(() => {
      if (showSupplierModal) {
        Animated.timing(modalAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    }, [showSupplierModal]);
    
    const closeModal = () => {
      Animated.timing(modalAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setShowSupplierModal(false));
    };
    
    if (!showSupplierModal || !supplierComparison) return null;
    
    return (
      <Animated.View style={[styles.modalOverlay, {
        opacity: modalAnim,
      }]}>
        <Animated.View style={[styles.supplierModalContent, {
          transform: [{
            scale: modalAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.8, 1]
            })
          }]
        }]}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>🤖 Comparação IA de Fornecedores</Text>
              <Text style={styles.modalSubtitle}>Sistema: {supplierComparison.systemPower} kWp • {supplierComparison.searchDate}</Text>
            </View>
            <TouchableOpacity onPress={closeModal}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          
          {/* Recomendação Principal */}
          <View style={styles.recommendationCard}>
            <View style={styles.recommendationHeader}>
              <Ionicons name="star" size={20} color="#FFD700" />
              <Text style={styles.recommendationTitle}>Melhor Recomendação IA</Text>
            </View>
            <Text style={styles.recommendationName}>{supplierComparison.recommendation.name}</Text>
            <Text style={styles.recommendationPrice}>R$ {supplierComparison.recommendation.totalCost.toFixed(0)}</Text>
            <Text style={styles.recommendationSavings}>{supplierComparison.recommendation.savings}</Text>
          </View>
          
          <ScrollView style={styles.suppliersScrollView}>
            {supplierComparison.suppliers.map((supplier, index) => (
              <View key={supplier.id} style={[styles.supplierCard, index === 0 && styles.bestSupplierCard]}>
                <View style={styles.supplierHeader}>
                  <View style={styles.supplierRank}>
                    <Text style={styles.rankNumber}>{index + 1}</Text>
                  </View>
                  <View style={styles.supplierInfo}>
                    <Text style={styles.supplierName}>{supplier.name}</Text>
                    <Text style={styles.supplierLocation}>{supplier.location}</Text>
                  </View>
                  <View style={styles.supplierRating}>
                    <Ionicons name="star" size={16} color="#FFD700" />
                    <Text style={styles.ratingText}>{supplier.rating}</Text>
                  </View>
                </View>
                
                <View style={styles.supplierDetails}>
                  <View style={styles.priceSection}>
                    <Text style={styles.totalPrice}>R$ {supplier.totalCost.toFixed(0)}</Text>
                    <Text style={styles.pricePerWp}>{supplier.priceRange}</Text>
                  </View>
                  
                  <View style={styles.supplierSpecs}>
                    <View style={styles.specItem}>
                      <Ionicons name="time" size={14} color="#666" />
                      <Text style={styles.specText}>{supplier.deliveryTime}</Text>
                    </View>
                    <View style={styles.specItem}>
                      <Ionicons name="shield-checkmark" size={14} color="#666" />
                      <Text style={styles.specText}>{supplier.warranty}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.brandsSection}>
                    <Text style={styles.brandsLabel}>Marcas:</Text>
                    <Text style={styles.brandsText}>{supplier.brands.join(', ')}</Text>
                  </View>
                  
                  <View style={styles.contactSection}>
                    <TouchableOpacity style={styles.contactButton}>
                      <Ionicons name="call" size={16} color="#4A90E2" />
                      <Text style={styles.contactText}>Contatar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.websiteButton}>
                      <Ionicons name="globe" size={16} color="#4A90E2" />
                      <Text style={styles.websiteText}>Site</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                
                {index === 0 && (
                  <View style={styles.bestBadge}>
                    <Text style={styles.bestBadgeText}>🏆 Melhor Opção</Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
          
          <View style={styles.modalFooter}>
            <Text style={styles.disclaimerText}>
              💡 Preços estimados baseados em dados de mercado. Solicite orçamentos oficiais.
            </Text>
          </View>
        </Animated.View>
      </Animated.View>
    );
  };

  const ModeSelector = () => (
    <View style={styles.modeSelector}>
      <Text style={styles.modeSelectorTitle}>Método de Cálculo</Text>
      <View style={styles.modeButtons}>
        <TouchableOpacity 
          style={[styles.modeButton, calculationMode === 'monthly' && styles.modeButtonActive]}
          onPress={() => setCalculationMode('monthly')}
        >
          <Ionicons name="calendar" size={20} color={calculationMode === 'monthly' ? '#fff' : '#4A90E2'} />
          <Text style={[styles.modeButtonText, calculationMode === 'monthly' && styles.modeButtonTextActive]}>Mensal</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.modeButton, calculationMode === 'panels' && styles.modeButtonActive]}
          onPress={() => setCalculationMode('panels')}
        >
          <Ionicons name="grid" size={20} color={calculationMode === 'panels' ? '#fff' : '#4A90E2'} />
          <Text style={[styles.modeButtonText, calculationMode === 'panels' && styles.modeButtonTextActive]}>Placas</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.modeButton, calculationMode === 'direct' && styles.modeButtonActive]}
          onPress={() => setCalculationMode('direct')}
        >
          <Ionicons name="flash" size={20} color={calculationMode === 'direct' ? '#fff' : '#4A90E2'} />
          <Text style={[styles.modeButtonText, calculationMode === 'direct' && styles.modeButtonTextActive]}>Direto</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const InputCard = ({ title, children, icon }) => (
    <View style={styles.inputCard}>
      <View style={styles.cardHeader}>
        <Ionicons name={icon} size={24} color="#4A90E2" />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );

  // Componente melhorado para input de meses
  const MonthlyInput = ({ value, onChange, index, error }) => {
    const inputRef = useRef(null);
    const [isFocused, setIsFocused] = useState(false);
    
    const handleChange = (text) => {
      // Apenas valores numéricos e ponto decimal
      const numericValue = text.replace(/[^0-9.]/g, '');
      // Garantir apenas um ponto decimal
      const parts = numericValue.split('.');
      if (parts.length > 2) {
        onChange(`${parts[0]}.${parts.slice(1).join('')}`);
      } else {
        onChange(numericValue);
      }
    };
    
    return (
      <TouchableOpacity
        style={[
          styles.monthlyInputWrapper,
          isFocused && { borderColor: '#4A90E2', borderWidth: 1.5 },
          error && styles.inputError
        ]}
        activeOpacity={0.8}
        onPress={() => inputRef.current && inputRef.current.focus()}
      >
        <Text style={styles.monthLabel}>Mês {index + 1}</Text>
        <TextInput
          ref={inputRef}
          style={styles.monthlyInput}
          placeholder="kWh"
          placeholderTextColor="#999"
          value={value}
          onChangeText={handleChange}
          keyboardType="decimal-pad"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          selectTextOnFocus
          returnKeyType="next"
          blurOnSubmit={false}
        />
      </TouchableOpacity>
    );
  };

  // Implementação de um componente de entrada melhorado
  const BetterInput = ({ placeholder, value, onChangeText, error, icon }) => {
    // Referência para o TextInput
    const inputRef = useRef(null);
    // Estado para controlar foco
    const [isFocused, setIsFocused] = useState(false);
    
    // Função para formatar valores numéricos
    const handleChangeText = (text) => {
      // Remover caracteres não numéricos, exceto ponto decimal
      const numericValue = text.replace(/[^0-9.]/g, '');
      // Garantir apenas um ponto decimal
      const parts = numericValue.split('.');
      if (parts.length > 2) {
        const formattedValue = `${parts[0]}.${parts.slice(1).join('')}`;
        onChangeText(formattedValue);
      } else {
        onChangeText(numericValue);
      }
    };
    
    return (
      <View style={styles.inputContainer}>
        <TouchableOpacity 
          style={[
            styles.inputWrapper, 
            error && styles.inputError,
            isFocused && { borderColor: '#4A90E2', borderWidth: 2 }
          ]}
          activeOpacity={0.8}
          onPress={() => {
            inputRef.current && inputRef.current.focus();
          }}
        >
          <Ionicons 
            name={icon} 
            size={20} 
            color={error ? '#FF6B6B' : (isFocused ? '#4A90E2' : '#999')} 
            style={styles.inputIcon} 
          />
          <TextInput
            ref={inputRef}
            style={[styles.input, { flex: 1 }]}
            placeholder={placeholder}
            placeholderTextColor="#999"
            value={value}
            onChangeText={handleChangeText}
            keyboardType="decimal-pad"
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            underlineColorAndroid="transparent"
            selectTextOnFocus
            returnKeyType="next"
            blurOnSubmit={false}
          />
          {value ? (
            <TouchableOpacity
              onPress={() => {
                onChangeText('');
                inputRef.current && inputRef.current.focus();
              }}
              style={{ padding: 8 }}
            >
              <Ionicons name="close-circle" size={16} color="#999" />
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>
        {error && <Text style={styles.errorText}>{error}</Text>}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.header, {
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }]
      }]}>
        <Animated.Image 
          source={require("./assets/LOGODALOJAOFICIAL1PNG.png")} 
          style={[styles.logo, {
            transform: [{ scale: scaleAnim }]
          }]} 
        />
        <Text style={styles.title}>Calculadora Solar</Text>
        <Text style={styles.subtitle}>Dimensione seu sistema fotovoltaico</Text>
      </Animated.View>
      
      <Animated.ScrollView 
        style={[styles.content, {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }]
        }]} 
        showsVerticalScrollIndicator={false}
      >
        <ModeSelector />
        
        <InputCard title="Configuração do Sistema" icon="settings">
          <BetterInput
            placeholder="Potência da placa (W)"
            value={panelPower}
            onChangeText={setPanelPower}
            error={errors.panelPower}
            icon="flash"
          />
        </InputCard>
        
        {calculationMode === 'monthly' && (
          <InputCard title="Consumo Mensal" icon="calendar">
            <View style={styles.monthlyGrid}>
              {monthlyConsumptions.map((value, index) => (
                <MonthlyInput
                  key={index}
                  value={value}
                  index={index}
                  error={errors.monthly}
                  onChange={(text) => {
                    const newValues = [...monthlyConsumptions];
                    newValues[index] = text;
                    setMonthlyConsumptions(newValues);
                  }}
                />
              ))}
            </View>
            {errors.monthly && <Text style={styles.errorText}>{errors.monthly}</Text>}
            <BetterInput
              placeholder="Acréscimo no consumo (kWh)"
              value={extraConsumption}
              onChangeText={setExtraConsumption}
              icon="add-circle"
            />
          </InputCard>
        )}
        
        {calculationMode === 'panels' && (
          <InputCard title="Número de Placas" icon="grid">
            <BetterInput
              placeholder="Quantidade de placas"
              value={numPanels}
              onChangeText={setNumPanels}
              error={errors.numPanels}
              icon="grid"
            />
          </InputCard>
        )}
        
        {calculationMode === 'direct' && (
          <InputCard title="Consumo Direto" icon="flash">
            <BetterInput
              placeholder="Consumo mensal (kWh)"
              value={directConsumption}
              onChangeText={setDirectConsumption}
              error={errors.directConsumption}
              icon="flash"
            />
          </InputCard>
        )}
        
        <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={styles.calculateButton} 
            onPress={calculateQuote}
            activeOpacity={0.8}
          >
            <Ionicons name="calculator" size={20} color="#fff" style={styles.buttonIcon} />
            <Text style={styles.calculateButtonText}>Calcular Sistema</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.clearButton} 
            onPress={clearForm}
            activeOpacity={0.7}
          >
            <Ionicons name="refresh" size={20} color="#4A90E2" style={styles.buttonIcon} />
            <Text style={styles.clearButtonText}>Limpar</Text>
          </TouchableOpacity>
        </View>
        
        <View style={styles.secondaryButtonContainer}>
          <TouchableOpacity 
            style={styles.secondaryButton} 
            onPress={() => setShowHistory(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="time" size={18} color="#64748B" style={styles.buttonIcon} />
            <Text style={styles.secondaryButtonText}>Histórico</Text>
          </TouchableOpacity>
          
          {quote && (
            <TouchableOpacity 
              style={styles.secondaryButton} 
              onPress={saveScenario}
              activeOpacity={0.7}
            >
              <Ionicons name="bookmark" size={18} color="#64748B" style={styles.buttonIcon} />
              <Text style={styles.secondaryButtonText}>Salvar Cenário</Text>
            </TouchableOpacity>
          )}
        </View>
        
        {quote !== null && (
          <Animated.View style={[styles.resultCard, {
            opacity: resultAnim,
            transform: [
              { scale: resultAnim },
              { translateY: Animated.multiply(resultAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [50, 0]
              }), 1) }
            ]
          }]}>
            <View style={styles.resultHeader}>
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
              <Text style={styles.resultTitle}>Resultado do Cálculo</Text>
            </View>
            <View style={styles.resultContent}>
              <View style={styles.resultItem}>
                <Ionicons name="flash" size={20} color="#FF9800" />
                <Text style={styles.resultLabel}>Potência necessária:</Text>
                <Text style={styles.resultValue}>{quote} kWp</Text>
              </View>
              {totalConsumption !== null && (
                <View style={styles.resultItem}>
                  <Ionicons name="speedometer" size={20} color="#2196F3" />
                  <Text style={styles.resultLabel}>Consumo estimado:</Text>
                  <Text style={styles.resultValue}>{totalConsumption} kWh/mês</Text>
                </View>
              )}
              <View style={styles.resultItem}>
                <Ionicons name="leaf" size={20} color="#4CAF50" />
                <Text style={styles.resultLabel}>CO₂ evitado/ano:</Text>
                <Text style={styles.resultValue}>{(totalConsumption * 12 * 0.0817).toFixed(1)} kg</Text>
              </View>
              <View style={styles.resultItem}>
                <Ionicons name="cash" size={20} color="#9C27B0" />
                <Text style={styles.resultLabel}>Economia estimada/mês:</Text>
                <Text style={styles.resultValue}>R$ {(totalConsumption * 0.65).toFixed(0)}</Text>
              </View>
            </View>
            
            <TouchableOpacity 
              style={styles.supplierButton} 
              onPress={findBestSuppliers}
              disabled={loadingSuppliers}
              activeOpacity={0.8}
            >
              {loadingSuppliers ? (
                <View style={styles.loadingContainer}>
                  <Text style={styles.loadingText}>🤖 IA analisando fornecedores...</Text>
                </View>
              ) : (
                <>
                  <Ionicons name="business" size={20} color="#fff" style={styles.buttonIcon} />
                  <Text style={styles.supplierButtonText}>Comparar Fornecedores com IA</Text>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>
        )}
        
        <ScenariosModal />
      </Animated.ScrollView>
      
      <HistoryModal />
      <SupplierModal />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#4A90E2',
    paddingTop: 50,
    paddingBottom: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: 15,
    resizeMode: 'contain',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#E3F2FD',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modeSelector: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  modeSelectorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 15,
    textAlign: 'center',
  },
  modeButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#4A90E2',
    backgroundColor: '#fff',
  },
  modeButtonActive: {
    backgroundColor: '#4A90E2',
  },
  modeButtonText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#4A90E2',
  },
  modeButtonTextActive: {
    color: '#fff',
  },
  inputCard: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
    marginLeft: 10,
  },
  inputContainer: {
    marginBottom: 15,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 15,
  },
  inputError: {
    borderColor: '#FF6B6B',
    backgroundColor: '#FFF5F5',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    color: '#2C3E50',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    marginTop: 5,
    marginLeft: 5,
  },
  monthlyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  monthlyInputWrapper: {
    width: '30%',
    marginBottom: 15,
  },
  monthLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 5,
    textAlign: 'center',
    fontWeight: '500',
  },
  monthlyInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 14,
    textAlign: 'center',
    color: '#2C3E50',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  calculateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A90E2',
    paddingVertical: 15,
    borderRadius: 12,
    marginRight: 10,
    shadowColor: '#4A90E2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  clearButton: {
    flex: 0.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingVertical: 15,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4A90E2',
  },
  buttonIcon: {
    marginRight: 8,
  },
  calculateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  clearButtonText: {
    color: '#4A90E2',
    fontSize: 16,
    fontWeight: '600',
  },
  resultCard: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
    marginLeft: 10,
  },
  resultContent: {
    gap: 15,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 15,
    borderRadius: 10,
  },
  resultLabel: {
    flex: 1,
    fontSize: 16,
    color: '#64748B',
    marginLeft: 10,
  },
  resultValue: {
     fontSize: 18,
     fontWeight: '600',
     color: '#2C3E50',
   },
   secondaryButtonContainer: {
     flexDirection: 'row',
     justifyContent: 'space-around',
     marginBottom: 20,
   },
   secondaryButton: {
     flexDirection: 'row',
     alignItems: 'center',
     backgroundColor: '#fff',
     paddingVertical: 12,
     paddingHorizontal: 20,
     borderRadius: 10,
     borderWidth: 1,
     borderColor: '#E2E8F0',
     shadowColor: '#000',
     shadowOffset: { width: 0, height: 1 },
     shadowOpacity: 0.05,
     shadowRadius: 2,
     elevation: 1,
   },
   secondaryButtonText: {
     color: '#64748B',
     fontSize: 14,
     fontWeight: '500',
   },
   modalOverlay: {
     position: 'absolute',
     top: 0,
     left: 0,
     right: 0,
     bottom: 0,
     backgroundColor: 'rgba(0, 0, 0, 0.5)',
     justifyContent: 'center',
     alignItems: 'center',
     zIndex: 1000,
   },
   modalContent: {
     backgroundColor: '#fff',
     borderRadius: 15,
     padding: 20,
     width: width * 0.9,
     maxHeight: '80%',
     shadowColor: '#000',
     shadowOffset: { width: 0, height: 4 },
     shadowOpacity: 0.25,
     shadowRadius: 8,
     elevation: 10,
   },
   modalHeader: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     alignItems: 'center',
     marginBottom: 20,
     paddingBottom: 15,
     borderBottomWidth: 1,
     borderBottomColor: '#E2E8F0',
   },
   modalTitle: {
     fontSize: 20,
     fontWeight: '600',
     color: '#2C3E50',
   },
   modalScroll: {
     maxHeight: 400,
   },
   emptyText: {
     textAlign: 'center',
     color: '#64748B',
     fontSize: 16,
     marginTop: 20,
   },
   historyItem: {
     backgroundColor: '#F8FAFC',
     borderRadius: 10,
     padding: 15,
     marginBottom: 10,
     borderLeftWidth: 3,
     borderLeftColor: '#4A90E2',
   },
   historyHeader: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     alignItems: 'center',
     marginBottom: 8,
   },
   historyDate: {
     fontSize: 14,
     fontWeight: '600',
     color: '#2C3E50',
   },
   historyMode: {
     fontSize: 12,
     color: '#4A90E2',
     backgroundColor: '#E3F2FD',
     paddingHorizontal: 8,
     paddingVertical: 2,
     borderRadius: 10,
   },
   historyDetail: {
     fontSize: 13,
     color: '#64748B',
     marginBottom: 2,
   },
   scenarioSection: {
     marginTop: 15,
     paddingTop: 15,
     borderTopWidth: 1,
     borderTopColor: '#E2E8F0',
   },
   scenarioTitle: {
     fontSize: 16,
     fontWeight: '600',
     color: '#2C3E50',
     marginBottom: 10,
   },
   scenarioItem: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     alignItems: 'center',
     backgroundColor: '#F8FAFC',
     borderRadius: 8,
     padding: 12,
     marginBottom: 8,
   },
   scenarioInfo: {
     flex: 1,
   },
   scenarioName: {
     fontSize: 14,
     fontWeight: '600',
     color: '#2C3E50',
   },
   scenarioDetails: {
     fontSize: 12,
     color: '#64748B',
     marginTop: 2,
   },
   scenarioActions: {
     flexDirection: 'row',
   },
   scenarioButton: {
     padding: 8,
     marginLeft: 5,
   },
   supplierButton: {
     backgroundColor: '#4A90E2',
     flexDirection: 'row',
     alignItems: 'center',
     justifyContent: 'center',
     paddingVertical: 15,
     borderRadius: 12,
     marginTop: 15,
     shadowColor: '#4A90E2',
     shadowOffset: { width: 0, height: 4 },
     shadowOpacity: 0.3,
     shadowRadius: 8,
     elevation: 5,
   },
   supplierButtonText: {
     color: '#fff',
     fontSize: 16,
     fontWeight: '600',
   },
   loadingContainer: {
     flexDirection: 'row',
     alignItems: 'center',
   },
   loadingText: {
     color: '#fff',
     fontSize: 16,
     fontWeight: '600',
   },
   supplierModalContent: {
     backgroundColor: '#fff',
     borderRadius: 15,
     padding: 20,
     width: width * 0.95,
     maxHeight: '90%',
     shadowColor: '#000',
     shadowOffset: { width: 0, height: 4 },
     shadowOpacity: 0.25,
     shadowRadius: 8,
     elevation: 10,
   },
   modalSubtitle: {
     fontSize: 14,
     color: '#666',
     marginTop: 5,
   },
   recommendationCard: {
     backgroundColor: '#FFF9C4',
     borderRadius: 12,
     padding: 15,
     marginBottom: 20,
     borderLeftWidth: 4,
     borderLeftColor: '#FFD700',
   },
   recommendationHeader: {
     flexDirection: 'row',
     alignItems: 'center',
     marginBottom: 10,
   },
   recommendationTitle: {
     fontSize: 16,
     fontWeight: '600',
     color: '#2C3E50',
     marginLeft: 8,
   },
   recommendationName: {
     fontSize: 18,
     fontWeight: 'bold',
     color: '#2C3E50',
     marginBottom: 5,
   },
   recommendationPrice: {
     fontSize: 20,
     fontWeight: 'bold',
     color: '#4A90E2',
     marginBottom: 5,
   },
   recommendationSavings: {
     fontSize: 14,
     color: '#4CAF50',
     fontWeight: '500',
   },
   suppliersScrollView: {
     maxHeight: 400,
   },
   supplierCard: {
     backgroundColor: '#F8FAFC',
     borderRadius: 12,
     padding: 15,
     marginBottom: 15,
     borderWidth: 1,
     borderColor: '#E2E8F0',
   },
   bestSupplierCard: {
     borderColor: '#FFD700',
     borderWidth: 2,
     backgroundColor: '#FFFBF0',
   },
   supplierHeader: {
     flexDirection: 'row',
     alignItems: 'center',
     marginBottom: 12,
   },
   supplierRank: {
     width: 30,
     height: 30,
     borderRadius: 15,
     backgroundColor: '#4A90E2',
     alignItems: 'center',
     justifyContent: 'center',
     marginRight: 12,
   },
   rankNumber: {
     color: '#fff',
     fontSize: 14,
     fontWeight: 'bold',
   },
   supplierInfo: {
     flex: 1,
   },
   supplierName: {
     fontSize: 16,
     fontWeight: '600',
     color: '#2C3E50',
   },
   supplierLocation: {
     fontSize: 12,
     color: '#666',
     marginTop: 2,
   },
   supplierRating: {
     flexDirection: 'row',
     alignItems: 'center',
   },
   ratingText: {
     marginLeft: 4,
     fontSize: 14,
     fontWeight: '600',
     color: '#2C3E50',
   },
   supplierDetails: {
     gap: 10,
   },
   priceSection: {
     alignItems: 'center',
     paddingVertical: 10,
     backgroundColor: '#fff',
     borderRadius: 8,
   },
   totalPrice: {
     fontSize: 20,
     fontWeight: 'bold',
     color: '#4A90E2',
   },
   pricePerWp: {
     fontSize: 12,
     color: '#666',
     marginTop: 2,
   },
   supplierSpecs: {
     flexDirection: 'row',
     justifyContent: 'space-between',
   },
   specItem: {
     flexDirection: 'row',
     alignItems: 'center',
     flex: 1,
   },
   specText: {
     marginLeft: 6,
     fontSize: 12,
     color: '#666',
   },
   brandsSection: {
     backgroundColor: '#fff',
     padding: 10,
     borderRadius: 8,
   },
   brandsLabel: {
     fontSize: 12,
     fontWeight: '600',
     color: '#2C3E50',
     marginBottom: 4,
   },
   brandsText: {
     fontSize: 12,
     color: '#666',
   },
   contactSection: {
     flexDirection: 'row',
     justifyContent: 'space-between',
   },
   contactButton: {
     flexDirection: 'row',
     alignItems: 'center',
     backgroundColor: '#E3F2FD',
     paddingVertical: 8,
     paddingHorizontal: 12,
     borderRadius: 8,
     flex: 0.48,
     justifyContent: 'center',
   },
   contactText: {
     marginLeft: 6,
     fontSize: 12,
     color: '#4A90E2',
     fontWeight: '500',
   },
   websiteButton: {
     flexDirection: 'row',
     alignItems: 'center',
     backgroundColor: '#E3F2FD',
     paddingVertical: 8,
     paddingHorizontal: 12,
     borderRadius: 8,
     flex: 0.48,
     justifyContent: 'center',
   },
   websiteText: {
     marginLeft: 6,
     fontSize: 12,
     color: '#4A90E2',
     fontWeight: '500',
   },
   bestBadge: {
     position: 'absolute',
     top: -5,
     right: -5,
     backgroundColor: '#FFD700',
     paddingHorizontal: 8,
     paddingVertical: 4,
     borderRadius: 12,
   },
   bestBadgeText: {
     fontSize: 10,
     fontWeight: 'bold',
     color: '#2C3E50',
   },
   modalFooter: {
     marginTop: 15,
     paddingTop: 15,
     borderTopWidth: 1,
     borderTopColor: '#E2E8F0',
   },
   disclaimerText: {
     fontSize: 12,
     color: '#666',
     textAlign: 'center',
     lineHeight: 16,
   },
 });

// Exportando o componente principal envolto em um tratador de erros para facilitar a depuração
export default function AppWithErrorBoundary() {
  return (
    <ErrorFallback>
      <SolarQuoteApp />
    </ErrorFallback>
  );
}
