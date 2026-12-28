import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { useToast } from '@astryxdesign/core/Toast';
import { ArrowRightLeft, Package, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import { KpiCard } from '../../../components/ui/KpiCard.tsx';
import { formatINR, formatISTDateTime, type OutletDto, type RasavaApiClient } from '../../../lib/index.ts';

interface RawMaterialRow extends Record<string, unknown> {
  id: string;
  sku: string | null;
  name: string;
  category: string;
  base_unit_code: string;
  purchase_unit_code: string;
  purchase_to_base_factor_th: number;
  current_stock_thousandths: number;
  par_level_thousandths: number;
  reorder_level_thousandths: number;
  avg_unit_cost_milli_paise: number;
  last_purchase_cost_minor: number;
}

interface RecipeRow extends Record<string, unknown> {
  id: string;
  target_name: string | null;
  target_type: string;
  selling_price_minor: number;
  recipe_cost_minor: number;
  gross_margin_minor: number;
  food_cost_pct: number;
  ingredients: Array<{
    raw_material_id: string;
    material_name: string;
    base_unit_code: string;
    quantity_thousandths: number;
    wastage_pct_bps: number;
    line_cost_minor: number;
  }>;
}

interface WastageRow extends Record<string, unknown> {
  id: string;
  material_name: string | null;
  item_name: string | null;
  quantity_thousandths: number;
  reason: string;
  cost_minor: number;
  notes: string;
  actor_name: string;
  created_at: string;
}

interface TransferRow extends Record<string, unknown> {
  id: string;
  transfer_number: string;
  from_outlet_id: string;
  from_outlet_name: string;
  to_outlet_id: string;
  to_outlet_name: string;
  status: string;
  created_at: string;
}

interface StockCountRow extends Record<string, unknown> {
  id: string;
  count_number: string;
  status: string;
  variance_cost_minor: number;
  counted_by: string;
  created_at: string;
}

interface MenuItemLite {
  id: string;
  name: string;
}

function fmtQty(th: number, unit = ''): string {
  const val = (th / 1000).toFixed(th % 1000 === 0 ? 0 : 2);
  return unit ? `${val} ${unit}` : val;
}

export function InventoryPage({
  api,
  outletId,
  outlets,
}: {
  api: RasavaApiClient;
  outletId: string;
  outlets: OutletDto[];
}) {
  const toast = useToast();
  const [tab, setTab] = useState<'materials' | 'recipes' | 'wastage' | 'counts' | 'transfers'>('materials');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);

  const [materials, setMaterials] = useState<RawMaterialRow[]>([]);
  const [recipes, setRecipes] = useState<RecipeRow[]>([]);
  const [wastage, setWastage] = useState<WastageRow[]>([]);
  const [counts, setCounts] = useState<StockCountRow[]>([]);
  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemLite[]>([]);
  const [valuation, setValuation] = useState<{ total_valuation_minor: number; low_stock_count: number }>({
    total_valuation_minor: 0,
    low_stock_count: 0,
  });

  // Add raw material dialog
  const [matOpen, setMatOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mCat, setMCat] = useState('Grocery');
  const [mBaseUnit, setMBaseUnit] = useState('kg');
  const [mOpening, setMOpening] = useState(0);
  const [mReorder, setMReorder] = useState(2);
  const [mCostRs, setMCostRs] = useState(100);
  const [busy, setBusy] = useState(false);

  // Add recipe dialog
  const [recOpen, setRecOpen] = useState(false);
  const [recItemId, setRecItemId] = useState('');
  const [recLines, setRecLines] = useState<Array<{ raw_material_id: string; qty: number; wastePct: number }>>([]);

  // Log wastage dialog
  const [wasteOpen, setWasteOpen] = useState(false);
  const [wMatId, setWMatId] = useState('');
  const [wQty, setWQty] = useState(0.5);
  const [wReason, setWReason] = useState('SPOILAGE');
  const [wNotes, setWNotes] = useState('');

  // Stock count dialog
  const [countOpen, setCountOpen] = useState(false);
  const [countMap, setCountMap] = useState<Record<string, number>>({});

  // Transfer dialog
  const [xferOpen, setXferOpen] = useState(false);
  const [xferToOutlet, setXferToOutlet] = useState('');
  const [xferMatId, setXferMatId] = useState('');
  const [xferQty, setXferQty] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mats, recs, wst, cnt, trf, val, menu] = await Promise.all([
        api.request<RawMaterialRow[]>(`/api/v1/outlets/${outletId}/inventory/materials`),
        api.request<RecipeRow[]>(`/api/v1/outlets/${outletId}/inventory/recipes`),
        api.request<WastageRow[]>(`/api/v1/outlets/${outletId}/inventory/wastage`),
        api.request<StockCountRow[]>(`/api/v1/outlets/${outletId}/inventory/stock-counts`),
        api.request<TransferRow[]>('/api/v1/inventory/transfers'),
        api.request<{ total_valuation_minor: number; low_stock_count: number }>(
          `/api/v1/outlets/${outletId}/reports/stock-valuation`,
        ),
        api.request<{ items?: MenuItemLite[] }>(`/api/v1/outlets/${outletId}/menu`).catch(() => ({ items: [] })),
      ]);
      setMaterials(mats);
      setRecipes(recs);
      setWastage(wst);
      setCounts(cnt);
      setTransfers(trf);
      setValuation(val);
      setMenuItems(menu.items ?? []);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load inventory' });
    } finally {
      setLoading(false);
    }
  }, [api, outletId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (lowOnly && m.current_stock_thousandths > m.reorder_level_thousandths) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
    });
  }, [lowOnly, materials, search]);

  async function handleSaveMaterial() {
    if (!mName.trim()) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/inventory/materials`, {
        method: 'POST',
        body: JSON.stringify({
          name: mName.trim(),
          category: mCat.trim() || 'General',
          base_unit_code: mBaseUnit,
          purchase_unit_code: mBaseUnit,
          purchase_to_base_factor_th: 1000,
          opening_stock_thousandths: Math.round((mOpening || 0) * 1000),
          reorder_level_thousandths: Math.round((mReorder || 0) * 1000),
          avg_unit_cost_milli_paise: Math.round((mCostRs || 0) * 100_000),
        }),
      });
      setMatOpen(false);
      setMName('');
      await load();
      toast({ type: 'info', body: 'Raw material saved & queued for POS sync.' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRecipe() {
    const valid = recLines.filter((l) => l.raw_material_id && l.qty > 0);
    if (!recItemId || valid.length === 0) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/inventory/recipes`, {
        method: 'POST',
        body: JSON.stringify({
          menu_item_id: recItemId,
          yield_quantity_thousandths: 1000,
          ingredients: valid.map((l) => ({
            raw_material_id: l.raw_material_id,
            quantity_thousandths: Math.round(l.qty * 1000),
            wastage_pct_bps: Math.round((l.wastePct || 0) * 100),
          })),
        }),
      });
      setRecOpen(false);
      await load();
      toast({ type: 'info', body: 'Recipe saved & synced to POS (auto-deducts on Bill Settle).' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Recipe save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleLogWastage() {
    if (!wMatId || wQty <= 0) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/inventory/wastage`, {
        method: 'POST',
        body: JSON.stringify({
          raw_material_id: wMatId,
          quantity_thousandths: Math.round(wQty * 1000),
          reason: wReason,
          notes: wNotes.trim(),
        }),
      });
      setWasteOpen(false);
      setWNotes('');
      await load();
      toast({ type: 'info', body: 'Wastage recorded.' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to record wastage' });
    } finally {
      setBusy(false);
    }
  }

  async function handlePostCount() {
    const items = Object.entries(countMap).map(([raw_material_id, qty]) => ({
      raw_material_id,
      counted_qty_thousandths: Math.max(0, Math.round(qty * 1000)),
    }));
    if (items.length === 0) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/inventory/stock-counts`, {
        method: 'POST',
        body: JSON.stringify({ notes: 'Physical audit', items, post_immediately: true }),
      });
      setCountOpen(false);
      await load();
      toast({ type: 'info', body: 'Stock count posted & variances adjusted.' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Count failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTransfer() {
    if (!xferToOutlet || !xferMatId || xferQty <= 0) return;
    setBusy(true);
    try {
      await api.request('/api/v1/inventory/transfers', {
        method: 'POST',
        body: JSON.stringify({
          from_outlet_id: outletId,
          to_outlet_id: xferToOutlet,
          items: [{ raw_material_id: xferMatId, quantity_thousandths: Math.round(xferQty * 1000) }],
        }),
      });
      setXferOpen(false);
      await load();
      toast({ type: 'info', body: 'Stock transfer dispatched.' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Transfer failed' });
    } finally {
      setBusy(false);
    }
  }

  const matColumns: TableColumn<RawMaterialRow>[] = [
    {
      key: 'name',
      header: 'Raw Material',
      width: proportional(1.5, { minWidth: 200 }),
      renderCell: (m) => (
        <VStack gap={0.5}>
          <Text weight="semibold" size="sm">{m.name}</Text>
          <Text type="supporting" color="secondary">{m.category}</Text>
        </VStack>
      ),
    },
    {
      key: 'current_stock_thousandths',
      header: 'On Hand',
      width: pixel(140),
      renderCell: (m) => {
        const isLow = m.current_stock_thousandths <= m.reorder_level_thousandths;
        return (
          <Token
            label={fmtQty(m.current_stock_thousandths, m.base_unit_code)}
            color={m.current_stock_thousandths < 0 ? 'red' : isLow ? 'yellow' : 'green'}
            size="sm"
          />
        );
      },
    },
    {
      key: 'reorder_level_thousandths',
      header: 'Reorder At',
      width: pixel(120),
      renderCell: (m) => <Text size="sm">{fmtQty(m.reorder_level_thousandths, m.base_unit_code)}</Text>,
    },
    {
      key: 'avg_unit_cost_milli_paise',
      header: 'Avg Cost',
      width: pixel(140),
      renderCell: (m) => (
        <Text size="sm">{formatINR(Math.round(m.avg_unit_cost_milli_paise / 1000))} / {m.base_unit_code}</Text>
      ),
    },
  ];

  const recipeColumns: TableColumn<RecipeRow>[] = [
    {
      key: 'target_name',
      header: 'Dish / Target',
      width: proportional(1.4, { minWidth: 200 }),
      renderCell: (r) => (
        <VStack gap={0.5}>
          <Text weight="semibold" size="sm">{r.target_name || '—'}</Text>
          <Text type="supporting" color="secondary">{r.ingredients.length} ingredient(s)</Text>
        </VStack>
      ),
    },
    { key: 'selling_price_minor', header: 'Price', width: pixel(110), renderCell: (r) => <Text size="sm">{formatINR(r.selling_price_minor)}</Text> },
    { key: 'recipe_cost_minor', header: 'Recipe Cost', width: pixel(120), renderCell: (r) => <Text size="sm">{formatINR(r.recipe_cost_minor)}</Text> },
    {
      key: 'food_cost_pct',
      header: 'Food Cost %',
      width: pixel(120),
      renderCell: (r) => (
        <Token
          label={`${r.food_cost_pct.toFixed(1)}%`}
          color={r.food_cost_pct > 38 ? 'red' : r.food_cost_pct > 30 ? 'yellow' : 'green'}
          size="sm"
        />
      ),
    },
    { key: 'gross_margin_minor', header: 'Gross Margin', width: pixel(120), renderCell: (r) => <Text size="sm" weight="semibold">{formatINR(r.gross_margin_minor)}</Text> },
  ];

  const wastageColumns: TableColumn<WastageRow>[] = [
    { key: 'created_at', header: 'When', width: pixel(160), renderCell: (w) => <Text size="sm">{formatISTDateTime(w.created_at)}</Text> },
    { key: 'material_name', header: 'Item / Material', width: proportional(1.2, { minWidth: 160 }), renderCell: (w) => <Text size="sm" weight="medium">{w.material_name || w.item_name || '—'}</Text> },
    { key: 'reason', header: 'Reason', width: pixel(120), renderCell: (w) => <Token label={w.reason} color="yellow" size="sm" /> },
    { key: 'quantity_thousandths', header: 'Qty', width: pixel(90), renderCell: (w) => <Text size="sm">{fmtQty(w.quantity_thousandths)}</Text> },
    { key: 'cost_minor', header: 'Loss Value', width: pixel(110), renderCell: (w) => <Text size="sm" weight="semibold">{formatINR(w.cost_minor)}</Text> },
  ];

  const otherOutlets = outlets.filter((o) => o.id !== outletId);

  if (loading) {
    return <Center padding={8}><Spinner size="md" /></Center>;
  }

  return (
    <VStack gap={4}>
      <Banner
        status="info"
        title="Petpooja-style auto-deduction enabled"
        description="Mapped recipes automatically deduct stock when an invoice is settled/paid — never on KOT fire. Negative stock is flagged here without blocking billing."
      />

      <Grid columns={{ minWidth: 190, max: 4, repeat: 'fit' }} gap={3}>
        <KpiCard label="Stock Valuation" value={formatINR(valuation.total_valuation_minor)} />
        <KpiCard label="Raw Materials" value={String(materials.length)} />
        <KpiCard label="Low Stock Alerts" value={String(valuation.low_stock_count)} />
        <KpiCard label="Active Recipes (BOM)" value={String(recipes.length)} />
      </Grid>

      <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
        <TabList value={tab} onChange={(v) => setTab(v as typeof tab)} size="sm">
          <Tab value="materials" label="Raw Materials" endContent={<Badge label={String(materials.length)} variant="neutral" />} />
          <Tab value="recipes" label="Recipes (BOM)" endContent={<Badge label={String(recipes.length)} variant="neutral" />} />
          <Tab value="wastage" label="Wastage" />
          <Tab value="counts" label="Stock Counts" />
          <Tab value="transfers" label="Transfers" />
        </TabList>
        <Button label="Refresh" size="sm" variant="secondary" icon={<Icon icon={RefreshCw} size="sm" />} onClick={() => void load()} />
      </HStack>

      {tab === 'materials' && (
        <VStack gap={3}>
          <HStack justify="between" wrap="wrap" gap={2}>
            <HStack gap={2} wrap="wrap">
              <TextInput label="Search" isLabelHidden type="search" placeholder="Search materials..." value={search} onChange={setSearch} startIcon={Search} size="sm" width={240} />
              <Button label={lowOnly ? 'Showing Low Stock' : 'Low Stock Only'} size="sm" variant={lowOnly ? 'primary' : 'secondary'} onClick={() => setLowOnly(!lowOnly)} />
            </HStack>
            <Button label="Add Material" size="sm" variant="primary" icon={<Icon icon={Plus} size="sm" />} onClick={() => setMatOpen(true)} />
          </HStack>
          {filteredMaterials.length === 0 ? (
            <EmptyState title="No Raw Materials Yet" description="Add ingredients like Paneer, Oil, Flour, or Packaging Boxes to start tracking cost & stock." icon={<Icon icon={Package} size="lg" />} />
          ) : (
            <Section variant="section" padding={0}>
              <Table data={filteredMaterials} columns={matColumns} idKey="id" hasHover />
            </Section>
          )}
        </VStack>
      )}

      {tab === 'recipes' && (
        <VStack gap={3}>
          <HStack justify="end">
            <Button
              label="Map Recipe"
              size="sm"
              variant="primary"
              icon={<Icon icon={Plus} size="sm" />}
              isDisabled={materials.length === 0 || menuItems.length === 0}
              onClick={() => {
                setRecItemId(menuItems[0]?.id ?? '');
                setRecLines([{ raw_material_id: materials[0]?.id ?? '', qty: 0.2, wastePct: 0 }]);
                setRecOpen(true);
              }}
            />
          </HStack>
          {recipes.length === 0 ? (
            <EmptyState title="No Recipes Mapped" description="Link raw materials to menu dishes to calculate exact food cost % and enable auto-deduction." icon={<Icon icon={Package} size="lg" />} />
          ) : (
            <Section variant="section" padding={0}>
              <Table data={recipes} columns={recipeColumns} idKey="id" hasHover />
            </Section>
          )}
        </VStack>
      )}

      {tab === 'wastage' && (
        <VStack gap={3}>
          <HStack justify="end">
            <Button
              label="Log Wastage"
              size="sm"
              variant="primary"
              icon={<Icon icon={Trash2} size="sm" />}
              isDisabled={materials.length === 0}
              onClick={() => {
                setWMatId(materials[0]?.id ?? '');
                setWasteOpen(true);
              }}
            />
          </HStack>
          <Section variant="section" padding={0}>
            <Table data={wastage} columns={wastageColumns} idKey="id" hasHover />
          </Section>
        </VStack>
      )}

      {tab === 'counts' && (
        <VStack gap={3}>
          <HStack justify="end">
            <Button
              label="New Physical Count"
              size="sm"
              variant="primary"
              icon={<Icon icon={Plus} size="sm" />}
              isDisabled={materials.length === 0}
              onClick={() => {
                const init: Record<string, number> = {};
                for (const m of materials) init[m.id] = Number((m.current_stock_thousandths / 1000).toFixed(2));
                setCountMap(init);
                setCountOpen(true);
              }}
            />
          </HStack>
          <Section variant="section" padding={0}>
            <Table
              data={counts}
              idKey="id"
              hasHover
              columns={[
                { key: 'count_number', header: 'Count #', width: pixel(120), renderCell: (c) => <Text weight="semibold">{c.count_number}</Text> },
                { key: 'status', header: 'Status', width: pixel(110), renderCell: (c) => <Token label={c.status} color="green" size="sm" /> },
                { key: 'variance_cost_minor', header: 'Variance Value', width: pixel(140), renderCell: (c) => <Text weight="semibold">{formatINR(c.variance_cost_minor)}</Text> },
                { key: 'counted_by', header: 'By', width: proportional(1, { minWidth: 140 }), renderCell: (c) => <Text size="sm">{c.counted_by}</Text> },
              ]}
            />
          </Section>
        </VStack>
      )}

      {tab === 'transfers' && (
        <VStack gap={3}>
          <HStack justify="end">
            <Button
              label="Dispatch Transfer"
              size="sm"
              variant="primary"
              icon={<Icon icon={ArrowRightLeft} size="sm" />}
              isDisabled={otherOutlets.length === 0 || materials.length === 0}
              onClick={() => {
                setXferToOutlet(otherOutlets[0]?.id ?? '');
                setXferMatId(materials[0]?.id ?? '');
                setXferOpen(true);
              }}
            />
          </HStack>
          <Section variant="section" padding={0}>
            <Table
              data={transfers}
              idKey="id"
              hasHover
              columns={[
                { key: 'transfer_number', header: 'Transfer #', width: pixel(120), renderCell: (t) => <Text weight="semibold">{t.transfer_number}</Text> },
                { key: 'from_outlet_name', header: 'Route', width: proportional(1.4, { minWidth: 220 }), renderCell: (t) => <Text size="sm">{t.from_outlet_name} → {t.to_outlet_name}</Text> },
                { key: 'status', header: 'Status', width: pixel(120), renderCell: (t) => <Token label={t.status} color={t.status === 'RECEIVED' ? 'green' : 'yellow'} size="sm" /> },
                {
                  key: 'id',
                  header: 'Action',
                  width: pixel(120),
                  renderCell: (t) =>
                    t.status === 'DISPATCHED' && t.to_outlet_id === outletId ? (
                      <Button
                        label="Receive"
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await api.request(`/api/v1/inventory/transfers/${t.id}/receive`, { method: 'POST' });
                          await load();
                          toast({ type: 'info', body: `${t.transfer_number} received into stock.` });
                        }}
                      />
                    ) : null,
                },
              ]}
            />
          </Section>
        </VStack>
      )}

      {/* Dialogs */}
      <FormDialog isOpen={matOpen} onClose={() => setMatOpen(false)} title="Add Raw Material" submitLabel="Save Material" isSubmitting={busy} isSubmitDisabled={!mName.trim()} onSubmit={handleSaveMaterial}>
        <TextInput label="Name" placeholder="e.g. Paneer, Basmati Rice" value={mName} onChange={setMName} isRequired />
        <Grid columns={{ minWidth: 150, max: 2, repeat: 'fit' }} gap={3}>
          <TextInput label="Category" value={mCat} onChange={setMCat} />
          <Selector label="Base Unit" options={[{ value: 'kg', label: 'kg' }, { value: 'l', label: 'l' }, { value: 'pcs', label: 'pcs' }, { value: 'g', label: 'g' }, { value: 'ml', label: 'ml' }]} value={mBaseUnit} onChange={(v) => v && setMBaseUnit(v)} />
          <NumberInput label="Opening Stock" value={mOpening} onChange={(v) => setMOpening(v ?? 0)} />
          <NumberInput label="Reorder Level" value={mReorder} onChange={(v) => setMReorder(v ?? 0)} min={0} />
          <NumberInput label="Avg Cost (₹ / unit)" value={mCostRs} onChange={(v) => setMCostRs(v ?? 0)} min={0} />
        </Grid>
      </FormDialog>

      <FormDialog isOpen={recOpen} onClose={() => setRecOpen(false)} title="Map Dish Recipe (BOM)" width={520} submitLabel="Save Recipe" isSubmitting={busy} onSubmit={handleSaveRecipe}>
        <Selector label="Menu Item" options={menuItems.map((m) => ({ value: m.id, label: m.name }))} value={recItemId} onChange={(v) => v && setRecItemId(v)} />
        {recLines.map((ln, idx) => (
          <Card key={idx} variant="muted" padding={3}>
            <Grid columns={{ minWidth: 120, max: 3, repeat: 'fit' }} gap={2}>
              <Selector label="Ingredient" options={materials.map((m) => ({ value: m.id, label: `${m.name} (${m.base_unit_code})` }))} value={ln.raw_material_id} onChange={(v) => v && setRecLines((prev) => prev.map((x, i) => (i === idx ? { ...x, raw_material_id: v } : x)))} />
              <NumberInput label="Qty per dish" value={ln.qty} onChange={(v) => setRecLines((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: v ?? 0 } : x)))} min={0.001} />
              <NumberInput label="Trim Loss %" value={ln.wastePct} onChange={(v) => setRecLines((prev) => prev.map((x, i) => (i === idx ? { ...x, wastePct: v ?? 0 } : x)))} min={0} max={80} />
            </Grid>
          </Card>
        ))}
        <Button label="Add Ingredient" size="sm" variant="secondary" icon={<Icon icon={Plus} size="sm" />} onClick={() => setRecLines([...recLines, { raw_material_id: materials[0]?.id ?? '', qty: 0.1, wastePct: 0 }])} />
      </FormDialog>

      <FormDialog isOpen={wasteOpen} onClose={() => setWasteOpen(false)} title="Log Wastage / Spoilage" submitLabel="Record Loss" submitVariant="destructive" isSubmitting={busy} onSubmit={handleLogWastage}>
        <Selector label="Raw Material" options={materials.map((m) => ({ value: m.id, label: `${m.name} (${m.base_unit_code})` }))} value={wMatId} onChange={(v) => v && setWMatId(v)} />
        <NumberInput label="Quantity Wasted" value={wQty} onChange={(v) => setWQty(v ?? 0)} min={0.01} />
        <Selector label="Reason" options={['SPOILAGE', 'OVER_PREP', 'DROPPED', 'EXPIRED', 'STAFF_MEAL', 'OTHER'].map((r) => ({ value: r, label: r.replace('_', ' ') }))} value={wReason} onChange={(v) => v && setWReason(v)} />
        <TextInput label="Notes" isOptional value={wNotes} onChange={setWNotes} />
      </FormDialog>

      <FormDialog isOpen={countOpen} onClose={() => setCountOpen(false)} title="Physical Stock Count" width={480} submitLabel="Post Adjustments" isSubmitting={busy} onSubmit={handlePostCount}>
        {materials.map((m) => (
          <HStack key={m.id} justify="between" vAlign="center" gap={3}>
            <VStack gap={0.5}>
              <Text weight="medium" size="sm">{m.name}</Text>
              <Text type="supporting" color="secondary">System: {fmtQty(m.current_stock_thousandths, m.base_unit_code)}</Text>
            </VStack>
            <NumberInput label={`Counted (${m.base_unit_code})`} isLabelHidden value={countMap[m.id] ?? 0} onChange={(v) => setCountMap({ ...countMap, [m.id]: v ?? 0 })} min={0} width={120} />
          </HStack>
        ))}
      </FormDialog>

      <FormDialog isOpen={xferOpen} onClose={() => setXferOpen(false)} title="Dispatch Stock Transfer" submitLabel="Dispatch" isSubmitting={busy} onSubmit={handleCreateTransfer}>
        <Selector label="Destination Outlet" options={otherOutlets.map((o) => ({ value: o.id, label: o.trade_name }))} value={xferToOutlet} onChange={(v) => v && setXferToOutlet(v)} />
        <Selector label="Raw Material" options={materials.map((m) => ({ value: m.id, label: `${m.name} (${fmtQty(m.current_stock_thousandths, m.base_unit_code)})` }))} value={xferMatId} onChange={(v) => v && setXferMatId(v)} />
        <NumberInput label="Quantity to Send" value={xferQty} onChange={(v) => setXferQty(v ?? 0)} min={0.01} />
      </FormDialog>

      <Heading level={6} color="secondary">{''}</Heading>
    </VStack>
  );
}
