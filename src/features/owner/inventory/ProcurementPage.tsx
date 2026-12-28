import { useCallback, useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { useToast } from '@astryxdesign/core/Toast';
import { Plus, RefreshCw } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import { formatINR, formatISTDateTime, type RasavaApiClient } from '../../../lib/index.ts';

interface SupplierRow extends Record<string, unknown> {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  gstin: string | null;
  payment_terms_days: number;
}

interface PoRow extends Record<string, unknown> {
  id: string;
  po_number: string;
  supplier_name: string;
  status: string;
  total_minor: number;
  created_at: string;
}

interface GrnRow extends Record<string, unknown> {
  id: string;
  grn_number: string;
  supplier_name: string;
  invoice_ref: string;
  total_minor: number;
  received_at: string;
}

interface MaterialLite {
  id: string;
  name: string;
  base_unit_code: string;
}

export function ProcurementPage({ api, outletId }: { api: RasavaApiClient; outletId: string }) {
  const toast = useToast();
  const [tab, setTab] = useState<'grn' | 'po' | 'suppliers'>('grn');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [grns, setGrns] = useState<GrnRow[]>([]);
  const [materials, setMaterials] = useState<MaterialLite[]>([]);

  const [supOpen, setSupOpen] = useState(false);
  const [sName, setSName] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sGstin, setSGstin] = useState('');
  const [sTerms, setSTerms] = useState(7);

  const [docOpen, setDocOpen] = useState<'po' | 'grn' | null>(null);
  const [dSupId, setDSupId] = useState('');
  const [dMatId, setDMatId] = useState('');
  const [dQty, setDQty] = useState(10);
  const [dCostRs, setDCostRs] = useState(100);
  const [dTaxPct, setDTaxPct] = useState(5);
  const [dInvRef, setDInvRef] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p, g, m] = await Promise.all([
        api.request<SupplierRow[]>('/api/v1/procurement/suppliers'),
        api.request<PoRow[]>(`/api/v1/outlets/${outletId}/procurement/purchase-orders`),
        api.request<GrnRow[]>(`/api/v1/outlets/${outletId}/procurement/grns`),
        api.request<MaterialLite[]>(`/api/v1/outlets/${outletId}/inventory/materials`),
      ]);
      setSuppliers(s);
      setPos(p);
      setGrns(g);
      setMaterials(m);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load procurement' });
    } finally {
      setLoading(false);
    }
  }, [api, outletId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSaveSupplier() {
    if (!sName.trim()) return;
    setBusy(true);
    try {
      await api.request('/api/v1/procurement/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: sName.trim(),
          phone: sPhone.trim(),
          gstin: sGstin.trim() || undefined,
          payment_terms_days: sTerms,
        }),
      });
      setSupOpen(false);
      setSName('');
      setSPhone('');
      setSGstin('');
      await load();
      toast({ type: 'info', body: 'Supplier added.' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to save supplier' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDoc() {
    if (!docOpen || !dSupId || !dMatId || dQty <= 0) return;
    setBusy(true);
    try {
      const items = [
        {
          raw_material_id: dMatId,
          quantity_thousandths: Math.round(dQty * 1000),
          unit_cost_minor: Math.round(dCostRs * 100),
          tax_rate_bps: Math.round(dTaxPct * 100),
        },
      ];
      if (docOpen === 'po') {
        await api.request(`/api/v1/outlets/${outletId}/procurement/purchase-orders`, {
          method: 'POST',
          body: JSON.stringify({ supplier_id: dSupId, items }),
        });
        toast({ type: 'info', body: 'Purchase Order created.' });
      } else {
        await api.request(`/api/v1/outlets/${outletId}/procurement/grns`, {
          method: 'POST',
          body: JSON.stringify({ supplier_id: dSupId, invoice_ref: dInvRef.trim(), items }),
        });
        toast({ type: 'info', body: 'GRN received — stock & weighted average cost updated.' });
      }
      setDocOpen(null);
      setDInvRef('');
      await load();
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <Center padding={8}><Spinner size="md" /></Center>;
  }

  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
        <TabList value={tab} onChange={(v) => setTab(v as typeof tab)} size="sm">
          <Tab value="grn" label="GRN / Purchases" />
          <Tab value="po" label="Purchase Orders" />
          <Tab value="suppliers" label="Suppliers" />
        </TabList>
        <HStack gap={2}>
          <Button label="Refresh" size="sm" variant="secondary" icon={<Icon icon={RefreshCw} size="sm" />} onClick={() => void load()} />
          {tab === 'suppliers' && (
            <Button label="Add Supplier" size="sm" variant="primary" icon={<Icon icon={Plus} size="sm" />} onClick={() => setSupOpen(true)} />
          )}
          {tab === 'po' && (
            <Button
              label="New PO"
              size="sm"
              variant="primary"
              icon={<Icon icon={Plus} size="sm" />}
              isDisabled={suppliers.length === 0 || materials.length === 0}
              onClick={() => {
                setDSupId(suppliers[0]?.id ?? '');
                setDMatId(materials[0]?.id ?? '');
                setDocOpen('po');
              }}
            />
          )}
          {tab === 'grn' && (
            <Button
              label="Receive Stock (GRN)"
              size="sm"
              variant="primary"
              icon={<Icon icon={Plus} size="sm" />}
              isDisabled={suppliers.length === 0 || materials.length === 0}
              onClick={() => {
                setDSupId(suppliers[0]?.id ?? '');
                setDMatId(materials[0]?.id ?? '');
                setDocOpen('grn');
              }}
            />
          )}
        </HStack>
      </HStack>

      {tab === 'grn' && (
        <Section variant="section" padding={0}>
          <Table
            data={grns}
            idKey="id"
            hasHover
            columns={[
              { key: 'grn_number', header: 'GRN #', width: pixel(120), renderCell: (g) => <Text weight="semibold">{g.grn_number}</Text> },
              { key: 'supplier_name', header: 'Supplier', width: proportional(1.4, { minWidth: 180 }), renderCell: (g) => <Text size="sm">{g.supplier_name}</Text> },
              { key: 'invoice_ref', header: 'Bill Ref', width: pixel(140), renderCell: (g) => <Text size="sm">{g.invoice_ref || '—'}</Text> },
              { key: 'total_minor', header: 'Total', width: pixel(120), renderCell: (g) => <Text weight="semibold">{formatINR(g.total_minor)}</Text> },
              { key: 'received_at', header: 'Received', width: pixel(160), renderCell: (g) => <Text size="sm">{formatISTDateTime(g.received_at)}</Text> },
            ]}
          />
        </Section>
      )}

      {tab === 'po' && (
        <Section variant="section" padding={0}>
          <Table
            data={pos}
            idKey="id"
            hasHover
            columns={[
              { key: 'po_number', header: 'PO #', width: pixel(120), renderCell: (p) => <Text weight="semibold">{p.po_number}</Text> },
              { key: 'supplier_name', header: 'Supplier', width: proportional(1.4, { minWidth: 180 }), renderCell: (p) => <Text size="sm">{p.supplier_name}</Text> },
              { key: 'status', header: 'Status', width: pixel(120), renderCell: (p) => <Token label={p.status} color={p.status === 'RECEIVED' ? 'green' : 'yellow'} size="sm" /> },
              { key: 'total_minor', header: 'Total', width: pixel(120), renderCell: (p) => <Text weight="semibold">{formatINR(p.total_minor)}</Text> },
              { key: 'created_at', header: 'Created', width: pixel(160), renderCell: (p) => <Text size="sm">{formatISTDateTime(p.created_at)}</Text> },
            ]}
          />
        </Section>
      )}

      {tab === 'suppliers' && (
        <Section variant="section" padding={0}>
          <Table
            data={suppliers}
            idKey="id"
            hasHover
            columns={[
              { key: 'name', header: 'Vendor', width: proportional(1.4, { minWidth: 190 }), renderCell: (s) => <Text weight="semibold">{s.name}</Text> },
              { key: 'phone', header: 'Phone', width: pixel(140), renderCell: (s) => <Text size="sm">{s.phone || '—'}</Text> },
              { key: 'gstin', header: 'GSTIN', width: pixel(170), renderCell: (s) => <Text type="code" size="sm">{s.gstin || '—'}</Text> },
              { key: 'payment_terms_days', header: 'Terms', width: pixel(110), renderCell: (s) => <Text size="sm">{s.payment_terms_days} days</Text> },
            ]}
          />
        </Section>
      )}

      <FormDialog isOpen={supOpen} onClose={() => setSupOpen(false)} title="Add Supplier" submitLabel="Save Supplier" isSubmitting={busy} isSubmitDisabled={!sName.trim()} onSubmit={handleSaveSupplier}>
        <TextInput label="Vendor Name" value={sName} onChange={setSName} isRequired />
        <Grid columns={{ minWidth: 150, max: 2, repeat: 'fit' }} gap={3}>
          <TextInput label="Phone" value={sPhone} onChange={setSPhone} />
          <NumberInput label="Payment Terms (days)" value={sTerms} onChange={(v) => setSTerms(v ?? 0)} min={0} max={365} />
        </Grid>
        <TextInput label="GSTIN" isOptional value={sGstin} onChange={(v) => setSGstin(v.toUpperCase())} />
      </FormDialog>

      <FormDialog isOpen={Boolean(docOpen)} onClose={() => setDocOpen(null)} title={docOpen === 'po' ? 'Create Purchase Order' : 'Receive Stock (GRN)'} submitLabel={docOpen === 'po' ? 'Create PO' : 'Receive & Update Stock'} isSubmitting={busy} onSubmit={handleSaveDoc}>
        <Selector label="Supplier" options={suppliers.map((s) => ({ value: s.id, label: s.name }))} value={dSupId} onChange={(v) => v && setDSupId(v)} />
        <Selector label="Raw Material" options={materials.map((m) => ({ value: m.id, label: `${m.name} (${m.base_unit_code})` }))} value={dMatId} onChange={(v) => v && setDMatId(v)} />
        <Grid columns={{ minWidth: 120, max: 3, repeat: 'fit' }} gap={3}>
          <NumberInput label="Quantity" value={dQty} onChange={(v) => setDQty(v ?? 0)} min={0.01} />
          <NumberInput label="Unit Cost (₹)" value={dCostRs} onChange={(v) => setDCostRs(v ?? 0)} min={0} />
          <NumberInput label="GST %" value={dTaxPct} onChange={(v) => setDTaxPct(v ?? 0)} min={0} max={28} />
        </Grid>
        {docOpen === 'grn' && <TextInput label="Supplier Bill / Invoice Ref" isOptional value={dInvRef} onChange={setDInvRef} />}
      </FormDialog>
    </VStack>
  );
}
