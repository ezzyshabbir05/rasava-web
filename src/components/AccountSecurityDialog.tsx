import { type FormEvent, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ApiError, type RasavaApiClient } from '../lib/index.ts';

interface AccountSecurityDialogProps {
  api: RasavaApiClient;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSignedOut: () => void;
}

export function AccountSecurityDialog({
  api,
  isOpen,
  onOpenChange,
  onSignedOut,
}: AccountSecurityDialogProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(null);
    setBusy(true);
    try {
      await api.request('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setOk('Password updated. Other sessions have been signed out.');
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Failed to update password');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogoutAll() {
    setErr(null);
    setBusy(true);
    try {
      await api.request('/api/v1/auth/logout-all', { method: 'POST' });
      onOpenChange(false);
      onSignedOut();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Could not sign out all devices');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={440} purpose="form">
      <VStack gap={4}>
        <DialogHeader
          title="Account Security"
          subtitle="Update your password or revoke all active browser sessions."
          onOpenChange={onOpenChange}
        />
        {err && <Banner status="error" title="Error" description={err} />}
        {ok && <Banner status="success" title="Updated" description={ok} />}
        <form onSubmit={handleChangePassword}>
          <FormLayout>
            <VStack gap={3}>
              <TextInput
                label="Current Password"
                type="password"
                isRequired
                value={currentPassword}
                onChange={setCurrentPassword}
              />
              <TextInput
                label="New Password (min 8 chars)"
                type="password"
                isRequired
                value={newPassword}
                onChange={setNewPassword}
              />
              <HStack hAlign="end">
                <Button type="submit" label="Update Password" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
        <Divider />
        <VStack gap={2}>
          <Text size="sm" color="secondary">
            Signs you out from every browser and device immediately.
          </Text>
          <HStack hAlign="between" vAlign="center">
            <Button label="Close" variant="secondary" onClick={() => onOpenChange(false)} />
            <Button label="Sign Out All Devices" variant="destructive" isLoading={busy} clickAction={handleLogoutAll} />
          </HStack>
        </VStack>
      </VStack>
    </Dialog>
  );
}
