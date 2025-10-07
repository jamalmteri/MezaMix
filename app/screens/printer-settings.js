// app/screens/printer-settings.js
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import {
    connectBluetoothPrinter,
    getBluetoothPrinters,
    getPrinterInfo,
    testPrinter,
} from "./../../services/PrintService";

const PrinterSettingsScreen = () => {
  const router = useRouter();
  
  const [printerInfo, setPrinterInfo] = useState(null);
  const [bluetoothDevices, setBluetoothDevices] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    loadPrinterInfo();
  }, []);

  const loadPrinterInfo = () => {
    const info = getPrinterInfo();
    setPrinterInfo(info);
    console.log('Printer Info:', info);
  };

  const handleScanPrinters = async () => {
    try {
      setScanning(true);
      setBluetoothDevices([]);
      
      console.log('Scanning for Bluetooth printers...');
      const result = await getBluetoothPrinters();
      
      if (result.success) {
        if (result.devices && result.devices.length > 0) {
          setBluetoothDevices(result.devices);
          Alert.alert(
            '✅ Printers Zimepatikana',
            `Nimeona printers ${result.devices.length}. Chagua moja kuunganisha.`,
            [{ text: 'Sawa' }]
          );
        } else {
          Alert.alert(
            '⚠️ Hakuna Printers',
            'Hakikisha printer iko ON na Bluetooth imewashwa.',
            [{ text: 'Sawa' }]
          );
        }
      } else {
        Alert.alert(
          '❌ Hitilafu',
          result.error || 'Imeshindikana ku-scan printers',
          [{ text: 'Sawa' }]
        );
      }
    } catch (error) {
      console.error('Scan error:', error);
      Alert.alert(
        '❌ Hitilafu',
        'Imeshindikana ku-scan. Jaribu tena.',
        [{ text: 'Sawa' }]
      );
    } finally {
      setScanning(false);
    }
  };

  const handleConnectPrinter = async (device) => {
    try {
      setConnecting(true);
      
      console.log('Connecting to:', device);
      const result = await connectBluetoothPrinter(
        device.inner_mac_address || device.address
      );
      
      if (result.success) {
        Alert.alert(
          '✅ Imeunganishwa!',
          `Printer "${device.device_name || device.name}" imeunganishwa kikamilifu!`,
          [
            { 
              text: '🖨️ Test Print', 
              onPress: () => handleTestPrint() 
            },
            { text: 'Sawa' }
          ]
        );
      } else {
        Alert.alert(
          '❌ Imeshindikana',
          result.error || 'Imeshindikana kuunganisha printer',
          [{ text: 'Sawa' }]
        );
      }
    } catch (error) {
      console.error('Connect error:', error);
      Alert.alert(
        '❌ Hitilafu',
        'Imeshindikana kuunganisha. Jaribu tena.',
        [{ text: 'Sawa' }]
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleTestPrint = async () => {
    try {
      setTesting(true);
      
      console.log('Testing printer...');
      const result = await testPrinter();
      
      if (result.success) {
        Alert.alert(
          '✅ Imefanikiwa!',
          `Test print imefanikiwa! Printer inafanya kazi (${result.method})`,
          [{ text: 'Vizuri!' }]
        );
      } else {
        if (result.needsConnection) {
          Alert.alert(
            '📡 Unganisha Printer',
            'Kwanza unganisha printer na ujaribu tena.',
            [{ text: 'Sawa' }]
          );
        } else if (result.noprinter) {
          Alert.alert(
            '⚠️ Hakuna Printer',
            'Hakuna printer iliyopatikana. Unganisha printer kwanza.',
            [{ text: 'Sawa' }]
          );
        } else {
          Alert.alert(
            '❌ Imeshindikana',
            result.error || 'Test print imeshindikana',
            [{ text: 'Sawa' }]
          );
        }
      }
    } catch (error) {
      console.error('Test print error:', error);
      Alert.alert(
        '❌ Hitilafu',
        'Imeshindikana ku-test printer',
        [{ text: 'Sawa' }]
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>Printer Settings</Text>
        
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content}>
        {/* Printer Status Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Printer Status</Text>
          
          <View style={styles.statusCard}>
            <View style={styles.statusRow}>
              <MaterialCommunityIcons 
                name="printer" 
                size={24} 
                color={printerInfo?.sunmiPrinter ? '#27AE60' : '#E74C3C'} 
              />
              <View style={styles.statusInfo}>
                <Text style={styles.statusLabel}>ESC/POS Printer</Text>
                <Text style={styles.statusValue}>
                  {printerInfo?.escposPrinter ? '✅ Available' : '❌ Not Available'}
                </Text>
              </View>
            </View>

            {!printerInfo?.hasPrinter && (
              <View style={styles.warningBox}>
                <MaterialCommunityIcons name="alert" size={20} color="#F39C12" />
                <Text style={styles.warningText}>
                  Hakuna printer iliyopatikana. Install printer libraries.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Test Printer Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Printer</Text>
          
          <TouchableOpacity
            style={[styles.button, styles.testButton]}
            onPress={handleTestPrint}
            disabled={testing || !printerInfo?.hasPrinter}
          >
            {testing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="printer-check" size={24} color="#fff" />
                <Text style={styles.buttonText}>Test Print</Text>
              </>
            )}
          </TouchableOpacity>
          
          <Text style={styles.helpText}>
            Bonyeza button hii kuweka test print. Itaprint "PRINTER TEST" page.
          </Text>
        </View>

        {/* Bluetooth Printers Section */}
        {printerInfo?.bluetoothPrinter && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bluetooth Printers</Text>
            
            <TouchableOpacity
              style={[styles.button, styles.scanButton]}
              onPress={handleScanPrinters}
              disabled={scanning}
            >
              {scanning ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="bluetooth-connect" size={24} color="#fff" />
                  <Text style={styles.buttonText}>Scan Printers</Text>
                </>
              )}
            </TouchableOpacity>
            
            <Text style={styles.helpText}>
              Hakikisha Bluetooth iko ON na printer iko karibu.
            </Text>

            {/* Bluetooth Devices List */}
            {bluetoothDevices.length > 0 && (
              <View style={styles.devicesList}>
                <Text style={styles.devicesTitle}>
                  Printers Zimepatikana ({bluetoothDevices.length})
                </Text>
                
                {bluetoothDevices.map((device, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.deviceCard}
                    onPress={() => handleConnectPrinter(device)}
                    disabled={connecting}
                  >
                    <MaterialCommunityIcons 
                      name="printer-wireless" 
                      size={32} 
                      color="#3498DB" 
                    />
                    <View style={styles.deviceInfo}>
                      <Text style={styles.deviceName}>
                        {device.device_name || device.name || 'Unknown Printer'}
                      </Text>
                      <Text style={styles.deviceAddress}>
                        {device.inner_mac_address || device.address || 'No address'}
                      </Text>
                    </View>
                    <MaterialCommunityIcons 
                      name="chevron-right" 
                      size={24} 
                      color="#7F8C8D" 
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Instructions Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Maelekezo</Text>
          
          <View style={styles.instructionsCard}>
            <View style={styles.instructionRow}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepText}>1</Text>
              </View>
              <Text style={styles.instructionText}>
                Kama una Sunmi device, printer tayari iko ready. Test tu!
              </Text>
            </View>

            <View style={styles.instructionRow}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepText}>2</Text>
              </View>
              <Text style={styles.instructionText}>
                Kwa Bluetooth printer, washa Bluetooth na bonyeza "Scan Printers"
              </Text>
            </View>

            <View style={styles.instructionRow}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepText}>3</Text>
              </View>
              <Text style={styles.instructionText}>
                Chagua printer kutoka kwenye list na unganisha
              </Text>
            </View>

            <View style={styles.instructionRow}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepText}>4</Text>
              </View>
              <Text style={styles.instructionText}>
                Bonyeza "Test Print" kuhakikisha inafanya kazi
              </Text>
            </View>
          </View>
        </View>

        {/* Troubleshooting Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tatizo? Jaribu Hizi:</Text>
          
          <View style={styles.troubleshootCard}>
            <View style={styles.troubleshootRow}>
              <MaterialCommunityIcons name="alert-circle" size={20} color="#F39C12" />
              <Text style={styles.troubleshootText}>
                Hakuna printer? Hakikisha printer iko ON
              </Text>
            </View>

            <View style={styles.troubleshootRow}>
              <MaterialCommunityIcons name="alert-circle" size={20} color="#F39C12" />
              <Text style={styles.troubleshootText}>
                Bluetooth haionekani? Washa Bluetooth na Location
              </Text>
            </View>

            <View style={styles.troubleshootRow}>
              <MaterialCommunityIcons name="alert-circle" size={20} color="#F39C12" />
              <Text style={styles.troubleshootText}>
                Print inafail? Unganisha tena na ujaribu
              </Text>
            </View>

            <View style={styles.troubleshootRow}>
              <MaterialCommunityIcons name="alert-circle" size={20} color="#F39C12" />
              <Text style={styles.troubleshootText}>
                Text ni garbled? Check printer encoding settings
              </Text>
            </View>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    backgroundColor: '#FF6B35',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 16,
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  statusInfo: {
    marginLeft: 16,
    flex: 1,
  },
  statusLabel: {
    fontSize: 14,
    color: '#2C3E50',
    fontWeight: '600',
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 13,
    color: '#7F8C8D',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3CD',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  warningText: {
    fontSize: 13,
    color: '#856404',
    flex: 1,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  testButton: {
    backgroundColor: '#27AE60',
  },
  scanButton: {
    backgroundColor: '#3498DB',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  helpText: {
    fontSize: 13,
    color: '#7F8C8D',
    marginTop: 10,
    lineHeight: 18,
  },
  devicesList: {
    marginTop: 20,
  },
  devicesTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 12,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  deviceInfo: {
    flex: 1,
    marginLeft: 16,
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 4,
  },
  deviceAddress: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  instructionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    color: '#2C3E50',
    lineHeight: 20,
    paddingTop: 4,
  },
  troubleshootCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  troubleshootRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 10,
  },
  troubleshootText: {
    flex: 1,
    fontSize: 13,
    color: '#2C3E50',
    lineHeight: 18,
  },
});

export default PrinterSettingsScreen;