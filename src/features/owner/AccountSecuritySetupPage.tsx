import { useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { CloudTopBar } from '../../components/CloudTopBar.tsx';
import { ApiError, type RasavaApiClient, type UserProfile } from '../../lib/index.ts';

export function AccountSecuritySetupPage({
  api,
  user,
  onCompleted,
  onLogout,
}: {
  api: RasavaApiClient;
  user: UserProfile;
  onCompleted: (updated: UserProfile) => void;
  onLogout: () => void;
}) {
  const toast = useToast();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.trim().length < 8) {
      setError('Set a permanent password of at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }

    setBusy(true);
    try {
      const updated = await api.request<UserProfile>('/api/v1/auth/complete-account-setup', {
        method: 'POST',
        body: JSON.stringify({
          new_password: newPassword.trim(),
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
        }),
      });
      toast({ type: 'info', body: 'Account password updated.' });
      onCompleted(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update account security.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      height="fill"
      header={
        <CloudTopBar
          subtitle="Account Security"
          endContent={<Button label="Sign Out" variant="ghost" size="sm" onClick={onLogout} />}
        />
      }
      content={
        <LayoutContent padding={0} isScrollable>
          <Center axis="both" padding={6} minHeight="100%">
            <Card padding={0} width="100%" maxWidth={520} elevation="low">
              <Section variant="transparent" padding={6}>
                <VStack gap={5} width="100%">
                  <VStack gap={1}>
                    <Heading level={2} weight="bold">
                      Secure your owner account
                    </Heading>
                    <Text color="secondary">
                      Replace the temporary password before configuring your outlets.
                    </Text>
                  </VStack>

                  {error && <Banner status="error" container="card" title="Check Details" description={error} />}

                  <form
                    id="account-security-setup-form"
                    onSubmit={(e) => void handleSubmit(e)}
                    noValidate
                  >
                    <FormLayout direction="vertical">
                      <TextInput
                        label="Login Email"
                        value={user.email}
                        isReadOnly
                        description="Assigned permanently by Rasava Admin."
                        width="100%"
                      />
                      <TextInput
                        label="New Permanent Password"
                        type="password"
                        isRequired
                        value={newPassword}
                        onChange={setNewPassword}
                        placeholder="Minimum 8 characters"
                        width="100%"
                      />
                      <TextInput
                        label="Confirm New Password"
                        type="password"
                        isRequired
                        value={confirmPassword}
                        onChange={setConfirmPassword}
                        placeholder="Re-enter password"
                        width="100%"
                      />
                      <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                        <TextInput
                          label="Full Name"
                          isRequired
                          value={fullName}
                          onChange={setFullName}
                          width="100%"
                        />
                        <TextInput
                          label="Mobile (+91)"
                          value={phone}
                          onChange={setPhone}
                          width="100%"
                        />
                      </Grid>
                    </FormLayout>
                  </form>
                </VStack>
              </Section>

              <Section variant="muted" paddingInline={6} paddingBlock={4} dividers={['top']}>
                <HStack justify="end" width="100%">
                  <Button
                    type="submit"
                    form="account-security-setup-form"
                    label="Save & Continue"
                    variant="primary"
                    isLoading={busy}
                  />
                </HStack>
              </Section>
            </Card>
          </Center>
        </LayoutContent>
      }
    />
  );
}
