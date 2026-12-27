import { useEffect, useState } from 'react';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import {
  ApiError,
  INDIA_GST_STATES,
  OUTLET_TYPE_OPTIONS,
  type OutletDto,
  type OutletType,
  type RasavaApiClient,
} from '../../lib/index.ts';

const MENU_EMPTY = '__EMPTY__';

export function AddOutletDialog({
  api,
  isOpen,
  onClose,
  existingOutlets,
  onCreated,
}: {
  api: RasavaApiClient;
  isOpen: boolean;
  onClose: () => void;
  existingOutlets: OutletDto[];
  onCreated: (created: OutletDto) => Promise<void> | void;
}) {
  const toast = useToast();
  const [newName, setNewName] = useState('');
  const [newLegal, setNewLegal] = useState('');
  const [newType, setNewType] = useState<OutletType>('DINE_IN');
  const [menuSource, setMenuSource] = useState<string>(MENU_EMPTY);
  const [copyFloorplan, setCopyFloorplan] = useState(false);
  const [newGstin, setNewGstin] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('Karnataka');
  const [newPin, setNewPin] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMenuSource(existingOutlets[0]?.id ?? MENU_EMPTY);
    }
  }, [isOpen, existingOutlets]);

  const typeInfo = OUTLET_TYPE_OPTIONS.find((o) => o.value === newType);
  const cloningFromOutlet = menuSource !== MENU_EMPTY;

  function reset() {
    setNewName('');
    setNewLegal('');
    setNewType('DINE_IN');
    setMenuSource(existingOutlets[0]?.id ?? MENU_EMPTY);
    setCopyFloorplan(false);
    setNewGstin('');
    setNewAddress('');
    setNewCity('');
    setNewState('Karnataka');
    setNewPin('');
    setNewPhone('');
  }

  async function handleSubmit() {
    setBusy(true);
    try {
      const created = await api.request<OutletDto>('/api/v1/outlets', {
        method: 'POST',
        body: JSON.stringify({
          trade_name: newName.trim(),
          legal_name: (newLegal || newName).trim(),
          outlet_type: newType,
          gstin: newGstin.trim() || undefined,
          address_line1: newAddress.trim(),
          city: newCity.trim(),
          state_name: newState.trim(),
          pincode: newPin.trim(),
          phone: newPhone.trim(),
          ...(cloningFromOutlet
            ? {
                clone_from_outlet_id: menuSource,
                clone_options: {
                  copy_menu: true,
                  copy_floorplan: copyFloorplan && Boolean(typeInfo?.recommendsTables),
                },
              }
            : {}),
        }),
      });
      reset();
      onClose();
      toast({ type: 'info', body: `${created.trade_name} created. Complete outlet setup to finish onboarding.` });
      await onCreated(created);
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Failed to add outlet' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Add New Outlet"
      subtitle="Every outlet manages its own independent menu."
      width={560}
      submitLabel="Create & Configure"
      isSubmitting={busy}
      onSubmit={() => void handleSubmit()}
    >
      <FormLayout>
        <VStack gap={3} width="100%">
          <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
            <TextInput label="Trade Name" isRequired value={newName} onChange={setNewName} placeholder="Indiranagar Branch" />
            <TextInput label="Legal Name" isRequired value={newLegal} onChange={setNewLegal} placeholder="Same as trade name" />
            <Selector
              label="Outlet Format"
              options={OUTLET_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              value={newType}
              onChange={(v) => v && setNewType(v as OutletType)}
            />
            {existingOutlets.length > 0 && (
              <Selector
                label="Menu & Config Starting Point"
                options={[
                  ...existingOutlets.map((o) => ({
                    value: o.id,
                    label: `Duplicate from ${o.trade_name}`,
                  })),
                  { value: MENU_EMPTY, label: 'Start with empty menu' },
                ]}
                value={menuSource}
                onChange={(v) => v && setMenuSource(v)}
              />
            )}
          </Grid>

          {cloningFromOutlet && (
            <VStack gap={1}>
              <Text size="sm" color="secondary">
                Copies a one-time independent snapshot of categories, dishes, variations, add-on groups, combos &amp; prices.
              </Text>
              {typeInfo?.recommendsTables && (
                <CheckboxInput
                  label="Also copy floor areas & dining tables"
                  value={copyFloorplan}
                  onChange={setCopyFloorplan}
                />
              )}
            </VStack>
          )}

          <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
            <TextInput
              label="GSTIN"
              isOptional
              value={newGstin}
              onChange={(v) => {
                const c = v.toUpperCase();
                setNewGstin(c);
                if (INDIA_GST_STATES[c.slice(0, 2)]) setNewState(INDIA_GST_STATES[c.slice(0, 2)]);
              }}
            />
            <TextInput label="Phone" isRequired value={newPhone} onChange={setNewPhone} />
          </Grid>
          <TextInput label="Address" isRequired value={newAddress} onChange={setNewAddress} />
          <Grid columns={{ minWidth: 140, max: 3, repeat: 'fit' }} gap={3}>
            <TextInput label="City" isRequired value={newCity} onChange={setNewCity} />
            <TextInput label="State" isRequired value={newState} onChange={setNewState} />
            <TextInput label="Pincode" isRequired value={newPin} onChange={setNewPin} />
          </Grid>
        </VStack>
      </FormLayout>
    </FormDialog>
  );
}
