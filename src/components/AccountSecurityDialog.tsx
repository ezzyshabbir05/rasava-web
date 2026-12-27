import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Monitor, Trash2 } from 'lucide-react';
import { FormDialog } from './ui/FormDialog.tsx';
import { ApiError, formatISTDateTime, type RasavaApiClient } from '../lib/index.ts';

interface ActiveSessionDto {
  family_id: string;
  device_label: string;
  ip_address: string | null;
  created_at: string;
  last_used_at: string;
  expires_at: string;
  is_current: boolean;
}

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
  const [sessions, setSessions] = useState<ActiveSessionDto[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const list = await api.request<ActiveSessionDto[]>('/api/v1/auth/sessions');
      setSessions(list);
    } catch {
      // non-fatal inside dialog
    } finally {
      setSessionsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (isOpen) {
      setErr(null);
      setOk(null);
      void loadSessions();
    }
  }, [isOpen, loadSessions]);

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
      setOk('Password updated. All other devices have been signed out.');
      await loadSessions();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Failed to update password');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeSession(familyId: string) {
    setErr(null);
    try {
      await api.request(`/api/v1/auth/sessions/${familyId}`, { method: 'DELETE' });
      await loadSessions();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Could not revoke session');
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
    <FormDialog
      isOpen={isOpen}
      onClose={() => onOpenChange(false)}
      title="Account Security & Sessions"
      subtitle="Manage active devices, change your password, or sign out everywhere."
      width={520}
      purpose="info"
      errorMessage={err}
      onDismissError={() => setErr(null)}
      footer={
        <HStack justify="between" vAlign="center" width="100%">
          <Button label="Close" variant="ghost" onClick={() => onOpenChange(false)} />
          <Button
            label="Sign Out All Devices"
            variant="destructive"
            isLoading={busy}
            clickAction={handleLogoutAll}
          />
        </HStack>
      }
    >
      <VStack gap={4} width="100%">
        {ok && <Banner status="success" title="Updated" description={ok} />}

        <VStack gap={2} width="100%">
          <HStack justify="between" vAlign="center" width="100%">
            <Text weight="semibold" size="sm">Active Browser Sessions ({sessions.length})</Text>
            <Button label="Refresh" size="sm" variant="ghost" isLoading={sessionsLoading} clickAction={loadSessions} />
          </HStack>
          <VStack gap={2} width="100%" style={{ maxHeight: 190, overflowY: 'auto' }}>
            {sessions.map((s) => (
              <Card key={s.family_id} variant="muted" padding={3}>
                <HStack justify="between" vAlign="center" gap={2} width="100%">
                  <HStack gap={2} vAlign="center">
                    <Icon icon={Monitor} size="sm" color="secondary" />
                    <VStack gap={0.5}>
                      <HStack gap={2} vAlign="center">
                        <Text size="sm" weight="medium">{s.device_label}</Text>
                        {s.is_current && <Badge label="This device" variant="success" />}
                      </HStack>
                      <Text type="supporting" color="secondary">
                        {s.ip_address || 'Unknown IP'} · Active {formatISTDateTime(s.last_used_at)}
                      </Text>
                    </VStack>
                  </HStack>
                  {!s.is_current && (
                    <Button
                      label="Revoke"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Trash2} size="sm" />}
                      clickAction={() => handleRevokeSession(s.family_id)}
                    />
                  )}
                </HStack>
              </Card>
            ))}
          </VStack>
        </VStack>

        <Divider />

        <form onSubmit={handleChangePassword} style={{ width: '100%' }}>
          <FormLayout>
            <VStack gap={3} width="100%">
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
              <HStack justify="end" width="100%">
                <Button type="submit" label="Update Password" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </VStack>
    </FormDialog>
  );
}
