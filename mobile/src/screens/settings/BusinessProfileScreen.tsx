import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  BrandLogo,
  CustomHeader,
  CustomInput,
  PrimaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useResponsiveLayout } from '../../utils/responsive';

export function BusinessProfileScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const { business, updateBusinessProfile } = useAuthStore();

  const [name, setName] = useState(business?.name ?? '');
  const [ownerName, setOwnerName] = useState(business?.ownerName ?? '');
  const [mobile, setMobile] = useState(business?.mobile ?? '');
  const [email, setEmail] = useState(business?.email ?? '');
  const [address, setAddress] = useState(business?.address ?? '');
  const [state, setState] = useState(business?.state ?? '');
  const [pinCode, setPinCode] = useState(business?.pinCode ?? '');
  const [gstin, setGstin] = useState(business?.gstin ?? '');

  const handleSave = async () => {
    if (!name.trim() || !mobile.trim()) {
      Alert.alert('Required', 'Business name and mobile number are required.');
      return;
    }
    await updateBusinessProfile({
      name: name.trim(),
      ownerName: ownerName.trim(),
      mobile: mobile.trim(),
      email: email.trim(),
      address: address.trim(),
      state: state.trim(),
      pinCode: pinCode.trim(),
      gstin: gstin.trim().toUpperCase(),
    });
    Alert.alert('Updated', 'Business profile saved.');
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Business Profile"
        subtitle="Displayed on GST invoices & receipts"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            layout.containerStyle,
            {
              paddingHorizontal: layout.horizontalPadding,
              paddingBottom: layout.stackBottomPadding,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoWrap}>
            <BrandLogo size={72} variant="primary" />
          </View>
          <View
            style={[
              styles.card,
              shadows.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                padding: layout.cardPadding,
              },
            ]}
          >
            <CustomInput label="Business Name" required value={name} onChangeText={setName} />
            <CustomInput label="Owner Name" required value={ownerName} onChangeText={setOwnerName} />
            <CustomInput label="Mobile" required value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
            <CustomInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <CustomInput label="Address" multiline value={address} onChangeText={setAddress} />
            <View style={styles.row}>
              <View style={styles.flex}>
                <CustomInput label="State" value={state} onChangeText={setState} />
              </View>
              <View style={styles.flex}>
                <CustomInput label="PIN Code" value={pinCode} onChangeText={setPinCode} keyboardType="number-pad" />
              </View>
            </View>
            <CustomInput label="GSTIN" value={gstin} onChangeText={setGstin} autoCapitalize="characters" />
            <PrimaryButton title="Save Business Profile" onPress={handleSave} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingTop: spacing.lg, gap: spacing.lg },
  logoWrap: { alignItems: 'center' },
  card: { borderRadius: radius.xl, borderWidth: 1, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
});
