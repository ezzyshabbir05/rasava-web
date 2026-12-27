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
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ShieldCheck } from 'lucide-react';
import { RasavaLogo } from '../icons.tsx';
import { ThemeToggleButton } from '../lib/theme.tsx';
import { ApiError, type AuthResponse, type RasavaApiClient } from '../lib/index.ts';

const COVER_IMAGE_URL = './Rasava_Login_Image.png';

export function LoginPage({
  api,
  onAuthenticated,
}: {
  api: RasavaApiClient;
  onAuthenticated: (res: AuthResponse) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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

  return (
    <Section variant="muted" padding={0} minHeight="100%">
      <Center axis="both" padding={6} minHeight="100%">
        <Card padding={0} width="100%" maxWidth={920} elevation="low">
          <Grid columns={{ minWidth: 320, max: 2, repeat: 'fit' }} gap={0} align="stretch">
            <Section variant="transparent" padding={6}>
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
                    <VStack gap={1.5} width="100%">
                      <Heading level={2} weight="bold">
                        Welcome back
                      </Heading>
                      <Text color="secondary" size="sm">
                        Sign in with your Rasava account. New restaurants are provisioned by Rasava Admin.
                      </Text>
                    </VStack>

                    {error && <Banner status="error" title="Authentication Error" description={error} />}

                    <form onSubmit={handleLogin}>
                      <FormLayout>
                        <VStack gap={4} width="100%">
                          <TextInput
                            label="Email Address"
                            type="email"
                            isRequired
                            size="lg"
                            value={email}
                            onChange={setEmail}
                            placeholder="owner@rasava.in"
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
                  </VStack>
                </StackItem>

                <HStack gap={1.5} hAlign="center" vAlign="center" width="100%">
                  <Icon icon={ShieldCheck} size="sm" color="secondary" />
                  <Text type="supporting" color="secondary">
                    Secured by Rasava Cloud
                  </Text>
                </HStack>
              </VStack>
            </Section>

            <Section variant="muted" padding={0}>
              <AspectRatio ratio={4 / 5} fit="cover">
                <img src={COVER_IMAGE_URL} alt="Rasava Cloud" />
              </AspectRatio>
            </Section>
          </Grid>
        </Card>
      </Center>
    </Section>
  );
}
