import { useState, type FormEvent } from 'react';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ShieldCheck } from 'lucide-react';
import { RasavaLogo } from '../icons.tsx';
import { LoginBackground } from './LoginBackground.tsx';
import { ThemeToggleButton } from '../lib/theme.tsx';
import {
  ApiError,
  INDIA_GST_STATES,
  type AuthResponse,
  type RasavaApiClient,
} from '../lib/index.ts';

const COVER_IMAGE_URL = './Rasava_Login_Image.png';

export function LoginPage({
  api,
  onAuthenticated,
}: {
  api: RasavaApiClient;
  onAuthenticated: (res: AuthResponse) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign in (auto-detects Admin vs Owner on backend)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Owner Registration
  const [businessName, setBusinessName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [outletName, setOutletName] = useState('');
  const [gstin, setGstin] = useState('');
  const [fssai, setFssai] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');

  function handleGstinChange(raw: string) {
    const clean = raw.toUpperCase();
    setGstin(clean);
    if (clean.length >= 2) {
      const found = INDIA_GST_STATES[clean.slice(0, 2)];
      if (found) setStateName(found);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.request<AuthResponse>('/api/v1/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email: email.trim(), password }),
      });
      api.setAccessToken(res.access_token);
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach Rasava Cloud.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.request<AuthResponse>('/api/v1/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          business_name: businessName,
          full_name: fullName,
          email: email.trim(),
          phone,
          password,
          outlet_name: outletName,
          gstin: gstin.trim() || undefined,
          fssai_number: fssai.trim() || undefined,
          address_line1: address,
          city,
          state_name: stateName,
          pincode,
        }),
      });
      api.setAccessToken(res.access_token);
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <LoginBackground>
      <Center axis="both" padding={6} style={{ minHeight: '100%' }}>
        <Card padding={6} width="100%" maxWidth={mode === 'login' ? 960 : 1040} elevation="low">
          <Grid
            columns={{ minWidth: 300, max: mode === 'login' ? 2 : 1, repeat: 'fit' }}
            gap={8}
            align="stretch"
          >
            <VStack gap={5} height="100%" justify="between">
              <HStack justify="between" vAlign="center" width="100%">
                <HStack gap={2} vAlign="center">
                  <Icon icon={RasavaLogo} color="accent" />
                  <Heading level={5} weight="bold">
                    Rasava Cloud
                  </Heading>
                </HStack>
                <ThemeToggleButton size="sm" variant="ghost" />
              </HStack>

              <StackItem size="fill">
                <VStack gap={4} width="100%" justify="center" height="100%">
                  <VStack gap={2} width="100%">
                    <Heading level={2} weight="bold">
                      {mode === 'login' ? 'Welcome back' : 'Register Restaurant'}
                    </Heading>
                    <Text color="secondary" size="sm">
                      {mode === 'login'
                        ? 'Sign in as Restaurant Owner or Platform Admin — your workspace adapts automatically.'
                        : 'Create your brand and first outlet. New outlets start Pending Activation (no free trial).'}
                    </Text>
                    <SegmentedControl
                      label="Authentication mode"
                      value={mode}
                      onChange={(next) => {
                        setMode(next as 'login' | 'register');
                        setError(null);
                      }}
                    >
                      <SegmentedControlItem label="Sign In" value="login" />
                      <SegmentedControlItem label="Create Outlet" value="register" />
                    </SegmentedControl>
                  </VStack>

                  {error && <Banner status="error" title="Authentication Error" description={error} />}

                  {mode === 'login' ? (
                    <form onSubmit={handleLogin} style={{ width: '100%' }}>
                      <FormLayout>
                        <VStack gap={4} width="100%">
                          <TextInput
                            label="Email Address"
                            type="email"
                            isRequired
                            size="lg"
                            value={email}
                            onChange={setEmail}
                            placeholder="owner@restaurant.in"
                          />
                          <TextInput
                            label="Password"
                            type="password"
                            isRequired
                            size="lg"
                            value={password}
                            onChange={setPassword}
                            placeholder="••••••••"
                          />
                          <Button
                            type="submit"
                            label="Sign In"
                            variant="primary"
                            size="lg"
                            width="100%"
                            isLoading={busy}
                          />
                        </VStack>
                      </FormLayout>
                    </form>
                  ) : (
                    <form onSubmit={handleRegister} style={{ width: '100%' }}>
                      <FormLayout>
                        <VStack gap={3} width="100%">
                          <Grid columns={{ minWidth: 180, max: 3, repeat: 'fit' }} gap={3}>
                            <TextInput label="Brand / Legal Name" isRequired value={businessName} onChange={setBusinessName} />
                            <TextInput label="Owner Name" isRequired value={fullName} onChange={setFullName} />
                            <TextInput label="Mobile (+91)" isRequired value={phone} onChange={setPhone} placeholder="+91 9876543210" />
                          </Grid>
                          <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={3}>
                            <TextInput label="Email Address" type="email" isRequired value={email} onChange={setEmail} />
                            <TextInput label="Password (min 8 chars)" type="password" isRequired value={password} onChange={setPassword} />
                          </Grid>
                          <Grid columns={{ minWidth: 180, max: 3, repeat: 'fit' }} gap={3}>
                            <TextInput label="First Outlet Name" isRequired value={outletName} onChange={setOutletName} />
                            <TextInput label="GSTIN" isOptional value={gstin} onChange={handleGstinChange} />
                            <TextInput label="FSSAI (14 digits)" isOptional value={fssai} onChange={setFssai} />
                          </Grid>
                          <TextInput label="Street Address" isRequired value={address} onChange={setAddress} />
                          <Grid columns={{ minWidth: 150, max: 3, repeat: 'fit' }} gap={3}>
                            <TextInput label="City" isRequired value={city} onChange={setCity} />
                            <TextInput label="State" isRequired value={stateName} onChange={setStateName} />
                            <TextInput label="Pincode" isRequired value={pincode} onChange={setPincode} />
                          </Grid>
                          <Button
                            type="submit"
                            label="Create Account & Outlet"
                            variant="primary"
                            size="lg"
                            width="100%"
                            isLoading={busy}
                          />
                        </VStack>
                      </FormLayout>
                    </form>
                  )}
                </VStack>
              </StackItem>

              <HStack gap={1.5} hAlign="center" vAlign="center" width="100%">
                <Icon icon={ShieldCheck} size="sm" color="secondary" />
                <Text type="supporting" color="secondary">
                  Secured by Rasava Cloud
                </Text>
              </HStack>
            </VStack>

            {mode === 'login' && (
              <Card variant="muted" padding={0} elevation="none" width="100%">
                <AspectRatio ratio={4 / 5} fit="cover">
                  <img src={COVER_IMAGE_URL} alt="Rasava Cloud" />
                </AspectRatio>
              </Card>
            )}
          </Grid>
        </Card>
      </Center>
    </LoginBackground>
  );
}
