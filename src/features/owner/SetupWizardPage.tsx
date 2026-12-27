import { useMemo, useRef, useState, type CSSProperties, type FocusEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
  VStack,
} from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { useToast } from '@astryxdesign/core/Toast';
import { AlertTriangle } from 'lucide-react';
import { CloudTopBar } from '../../components/CloudTopBar.tsx';
import {
  ApiError,
  INDIA_GST_STATES,
  type OutletDto,
  type RasavaApiClient,
  type UserProfile,
} from '../../lib/index.ts';

/**
 * First-login restaurant onboarding wizard built on Astryx's official
 * `form-wizard-vertical` template pattern:
 * - Persistent vertical Stepper rail in `start` (rotates to horizontal header below 1000px)
 * - Contextual Helpful Tips panel in `end` (≥ 1320px) driven by field focus
 * - Single `errorsByStep` derivation gated by `attempted`
 * - Login email is strictly read-only; changing temporary password is required.
 */

const STEPS = [
  {
    label: 'Account security',
    description: 'Set your permanent password and confirm owner contact details.',
    help: [
      'Your login email is assigned permanently by Rasava Admin.',
      'Choose a strong password (at least 8 characters) to replace the temporary password.',
      'Other signed-in browsers are logged out automatically when your password changes.',
    ],
  },
  {
    label: 'Restaurant & outlet',
    description: 'Complete your outlet address and optional GSTIN / FSSAI compliance details.',
    help: [
      'Printed verbatim on customer bills and thermal receipts.',
      'Entering a GSTIN auto-detects the GST state code for CGST/SGST calculation.',
      'Day cutoff hour groups late-night bills (e.g. 4 AM IST) into the previous business day.',
    ],
  },
  {
    label: 'Billing & GST settings',
    description: 'Configure tax pricing, invoice numbering, and Manager Approval safeguards.',
    help: [
      'Tax Exclusive adds GST on top of menu prices; Tax Inclusive extracts GST inside menu prices.',
      'Use {FY} and {SEQ:5} tokens for Rule 46 compliant invoice numbering.',
      'Manager Approval requires an authorized Manager or Owner username & password before voids or reprints.',
    ],
  },
  {
    label: 'Review & launch',
    description: 'Confirm your setup details before opening your Rasava Cloud dashboard.',
    help: [
      'All settings sync live to your paired Master Station right after launch.',
      'Menu items, tables, and POS Staff Accounts are managed independently inside the dashboard.',
      'Use the step rail to jump back and adjust any detail before launching.',
    ],
  },
];

const FIELD_HELP: Record<string, string[]> = {
  newPassword: [
    'Must be at least 8 characters long.',
    'Replaces the one-time password shared by Rasava Admin.',
  ],
  confirmPassword: [
    'Re-enter your new password exactly to prevent typos.',
  ],
  gstin: [
    'Leave blank if your outlet is unregistered or not yet GST-registered.',
    'First two digits automatically set your GST state.',
  ],
  invoiceTemplate: [
    'Example: INV/{FY}/{SEQ:5} → INV/26-27/00001.',
    'Keeps numbering sequential per financial year.',
  ],
};

const MEASURE = 640;
const PANEL_WIDTH = 300;
const LAYOUT_INSET = 16;
const footerLean: CSSProperties = { marginInlineStart: PANEL_WIDTH - LAYOUT_INSET };

export function SetupWizardPage({
  api,
  user,
  outlet,
  onCompleted,
  onLogout,
}: {
  api: RasavaApiClient;
  user: UserProfile;
  outlet: OutletDto;
  onCompleted: (updatedUser: UserProfile) => void;
  onLogout: () => void;
}) {
  const toast = useToast();
  const hasGuidance = useMediaQuery('(min-width: 1320px)');
  const hasRail = useMediaQuery('(min-width: 1000px)');

  const [step, setStep] = useState(0);
  const [attempted, setAttempted] = useState<ReadonlySet<number>>(() => new Set());
  const [helpKey, setHelpKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Step 1 — Account Security (email strictly read-only)
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone || outlet.phone || '');

  // Step 2 — Restaurant & Outlet
  const [tradeName, setTradeName] = useState(outlet.trade_name);
  const [legalName, setLegalName] = useState(outlet.legal_name);
  const [gstin, setGstin] = useState(outlet.gstin || '');
  const [fssai, setFssai] = useState(outlet.fssai_number || '');
  const [address, setAddress] = useState(outlet.address_line1);
  const [city, setCity] = useState(outlet.city);
  const [stateName, setStateName] = useState(outlet.state_name);
  const [pincode, setPincode] = useState(outlet.pincode === '000000' ? '' : outlet.pincode);
  const [cutoffHour, setCutoffHour] = useState(outlet.day_cutoff_hour ?? 4);

  // Step 3 — Billing & GST Rules
  const [gstType, setGstType] = useState('REGULAR');
  const [taxMode, setTaxMode] = useState('EXCLUSIVE');
  const [roundOff, setRoundOff] = useState('NEAREST_WHOLE');
  const [invoiceTemplate, setInvoiceTemplate] = useState('INV/{FY}/{SEQ:5}');
  const [kotPrefix, setKotPrefix] = useState('KOT');
  const [approvalForCancel, setApprovalForCancel] = useState(true);
  const [approvalForReprint, setApprovalForReprint] = useState(true);

  const mustChangePw = Boolean(user.must_change_password);

  const fieldRefs = {
    newPassword: useRef<HTMLInputElement>(null),
    confirmPassword: useRef<HTMLInputElement>(null),
    fullName: useRef<HTMLInputElement>(null),
    tradeName: useRef<HTMLInputElement>(null),
    address: useRef<HTMLInputElement>(null),
    city: useRef<HTMLInputElement>(null),
    pincode: useRef<HTMLInputElement>(null),
    gstin: useRef<HTMLInputElement>(null),
    invoiceTemplate: useRef<HTMLInputElement>(null),
  };

  const errorsByStep = useMemo<Array<Record<string, string>>>(() => {
    const security: Record<string, string> = {};
    if (mustChangePw && !newPassword.trim()) {
      security.newPassword = 'Set a new password to replace the temporary password.';
    } else if (newPassword && newPassword.length < 8) {
      security.newPassword = 'Password must be at least 8 characters long.';
    }
    if ((newPassword || confirmPassword) && newPassword !== confirmPassword) {
      security.confirmPassword = 'Passwords do not match.';
    }
    if (fullName.trim().length < 2) {
      security.fullName = 'Enter the owner full name.';
    }

    const outletErrs: Record<string, string> = {};
    if (!tradeName.trim()) outletErrs.tradeName = 'Enter the restaurant trade name.';
    if (!address.trim()) outletErrs.address = 'Enter the street address.';
    if (!city.trim()) outletErrs.city = 'Enter the city.';
    if (!/^\d{6}$/.test(pincode.trim())) {
      outletErrs.pincode = 'Enter a valid 6-digit Indian pincode.';
    }

    const billing: Record<string, string> = {};
    if (!invoiceTemplate.trim()) {
      billing.invoiceTemplate = 'Invoice template cannot be blank.';
    }

    return [security, outletErrs, billing, {}];
  }, [
    mustChangePw,
    newPassword,
    confirmPassword,
    fullName,
    tradeName,
    address,
    city,
    pincode,
    invoiceTemplate,
  ]);

  const shownErrors = (i: number) => (attempted.has(i) ? errorsByStep[i] : {});
  const currentErrors = shownErrors(step);
  const isLastStep = step === STEPS.length - 1;
  const outstanding = STEPS.map((s, i) => ({
    ...s,
    index: i,
    issues: Object.values(shownErrors(i)),
  })).filter((s) => s.index !== step && s.issues.length > 0);

  const onFormFocus = (e: FocusEvent<HTMLElement>) => {
    const hit = (Object.keys(fieldRefs) as Array<keyof typeof fieldRefs>).find(
      (k) => fieldRefs[k].current === e.target,
    );
    setHelpKey(hit && FIELD_HELP[hit] ? hit : null);
  };

  const onFormBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setHelpKey(null);
  };

  const markAttempted = (i: number) => setAttempted((prev) => new Set(prev).add(i));

  async function handleFinish() {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const updated = await api.request<UserProfile>('/api/v1/auth/complete-setup', {
        method: 'POST',
        body: JSON.stringify({
          new_password: newPassword.trim() || undefined,
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
          outlet_id: outlet.id,
          trade_name: tradeName.trim(),
          legal_name: legalName.trim() || tradeName.trim(),
          gstin: gstin.trim() || undefined,
          fssai_number: fssai.trim() || undefined,
          address_line1: address.trim(),
          city: city.trim(),
          state_name: stateName.trim(),
          pincode: pincode.trim(),
          day_cutoff_hour: cutoffHour,
          gst_registration_type: gstType,
          tax_pricing_mode: taxMode,
          round_off_mode: roundOff,
          invoice_number_template: invoiceTemplate.trim(),
          kot_prefix: kotPrefix.trim() || 'KOT',
          require_manager_approval_for_cancel: approvalForCancel,
          require_manager_approval_for_reprint: approvalForReprint,
        }),
      });
      toast({ type: 'info', body: 'Setup complete — welcome to Rasava Cloud!' });
      onCompleted(updated);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Could not complete setup.');
    } finally {
      setSubmitting(false);
    }
  }

  const goNext = () => {
    markAttempted(step);
    const target = Object.keys(errorsByStep[step])
      .map((k) => fieldRefs[k as keyof typeof fieldRefs]?.current)
      .find(Boolean);
    if (target) {
      target.focus();
      return;
    }
    if (Object.keys(errorsByStep[step]).length > 0) return;

    if (isLastStep) {
      const firstBroken = errorsByStep.findIndex((errs) => Object.keys(errs).length > 0);
      if (firstBroken !== -1) {
        markAttempted(firstBroken);
        setStep(firstBroken);
        return;
      }
      void handleFinish();
      return;
    }
    setStep((s) => s + 1);
  };

  const goTo = (index: number) => {
    if (index > step) markAttempted(step);
    setStep(index);
  };

  const stepNodes = (hasDescriptions: boolean) =>
    STEPS.map((s, i) => {
      const hasError = Object.keys(shownErrors(i)).length > 0;
      return (
        <Step
          key={s.label}
          step={i}
          label={s.label}
          description={hasDescriptions ? s.description : undefined}
          status={hasError ? 'error' : undefined}
          indicator={hasError ? <Icon icon={AlertTriangle} size="sm" /> : 'number'}
        />
      );
    });

  return (
    <Layout
      height="fill"
      padding={4}
      header={
        <LayoutHeader hasDivider>
          <VStack gap={3}>
            <CloudTopBar
              subtitle="Setup"
              contextLabel={outlet.trade_name}
              endContent={<Button label="Sign Out" variant="ghost" size="sm" onClick={onLogout} />}
            />
            {!hasRail && (
              <Stepper
                activeStep={step}
                orientation="horizontal"
                onStepClick={goTo}
                label="Setup progress"
              >
                {stepNodes(false)}
              </Stepper>
            )}
          </VStack>
        </LayoutHeader>
      }
      start={
        hasRail ? (
          <LayoutPanel width={PANEL_WIDTH}>
            <Stepper
              activeStep={step}
              orientation="vertical"
              onStepClick={goTo}
              label="Setup progress"
            >
              {stepNodes(true)}
            </Stepper>
          </LayoutPanel>
        ) : undefined
      }
      end={
        hasGuidance ? (
          <LayoutPanel width={PANEL_WIDTH} role="complementary" label="Helpful tips">
            <VStack gap={3}>
              <Heading level={5} accessibilityLevel={2}>
                Helpful tips
              </Heading>
              <List listStyle="disc" density="compact">
                {((helpKey && FIELD_HELP[helpKey]) || STEPS[step].help).map((tip) => (
                  <ListItem
                    key={tip}
                    label={
                      <Text type="body" color="secondary" size="sm">
                        {tip}
                      </Text>
                    }
                  />
                ))}
              </List>
            </VStack>
          </LayoutPanel>
        ) : undefined
      }
      content={
        <LayoutContent role="main">
          <Center axis="horizontal">
            <VStack
              gap={6}
              width="100%"
              maxWidth={MEASURE}
              onFocusCapture={onFormFocus}
              onBlurCapture={onFormBlur}
            >
              <VStack gap={1}>
                <Heading level={1}>{STEPS[step].label}</Heading>
                <Text type="body" color="secondary">
                  {STEPS[step].description}
                </Text>
                <Text type="supporting" color="secondary">
                  Fields marked required must be filled before you can continue.
                </Text>
              </VStack>

              {submitError && (
                <Banner status="error" title="Setup Failed" description={submitError} />
              )}

              {step === 0 && (
                <FormLayout defaultOptionality="optional">
                  <TextInput
                    label="Login Email (Assigned by Admin)"
                    value={user.email}
                    isReadOnly
                    description="Email cannot be changed after provisioning."
                  />
                  <TextInput
                    label="New Permanent Password"
                    ref={fieldRefs.newPassword}
                    type="password"
                    isRequired={mustChangePw}
                    value={newPassword}
                    onChange={setNewPassword}
                    placeholder="Minimum 8 characters"
                    status={currentErrors.newPassword ? { type: 'error', message: currentErrors.newPassword } : undefined}
                  />
                  <TextInput
                    label="Confirm New Password"
                    ref={fieldRefs.confirmPassword}
                    type="password"
                    isRequired={mustChangePw}
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Re-enter password"
                    status={currentErrors.confirmPassword ? { type: 'error', message: currentErrors.confirmPassword } : undefined}
                  />
                  <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                    <TextInput
                      label="Owner Full Name"
                      ref={fieldRefs.fullName}
                      isRequired
                      value={fullName}
                      onChange={setFullName}
                      status={currentErrors.fullName ? { type: 'error', message: currentErrors.fullName } : undefined}
                    />
                    <TextInput label="Mobile (+91)" value={phone} onChange={setPhone} />
                  </Grid>
                </FormLayout>
              )}

              {step === 1 && (
                <FormLayout defaultOptionality="optional">
                  <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                    <TextInput
                      label="Trade Name"
                      ref={fieldRefs.tradeName}
                      isRequired
                      value={tradeName}
                      onChange={setTradeName}
                      status={currentErrors.tradeName ? { type: 'error', message: currentErrors.tradeName } : undefined}
                    />
                    <TextInput label="Legal Name" value={legalName} onChange={setLegalName} />
                    <TextInput
                      label="GSTIN"
                      ref={fieldRefs.gstin}
                      value={gstin}
                      onChange={(v) => {
                        const c = v.toUpperCase();
                        setGstin(c);
                        if (INDIA_GST_STATES[c.slice(0, 2)]) setStateName(INDIA_GST_STATES[c.slice(0, 2)]);
                      }}
                      placeholder="29ABCDE1234F1Z5"
                    />
                    <TextInput label="FSSAI (14 digits)" value={fssai} onChange={setFssai} />
                  </Grid>
                  <TextInput
                    label="Street Address"
                    ref={fieldRefs.address}
                    isRequired
                    value={address}
                    onChange={setAddress}
                    status={currentErrors.address ? { type: 'error', message: currentErrors.address } : undefined}
                  />
                  <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                    <TextInput
                      label="City"
                      ref={fieldRefs.city}
                      isRequired
                      value={city}
                      onChange={setCity}
                      status={currentErrors.city ? { type: 'error', message: currentErrors.city } : undefined}
                    />
                    <TextInput label="State" isRequired value={stateName} onChange={setStateName} />
                    <TextInput
                      label="Pincode"
                      ref={fieldRefs.pincode}
                      isRequired
                      value={pincode}
                      onChange={(v) => setPincode(v.replace(/\D+/g, '').slice(0, 6))}
                      placeholder="560001"
                      status={currentErrors.pincode ? { type: 'error', message: currentErrors.pincode } : undefined}
                    />
                  </Grid>
                  <NumberInput
                    label="Business Day Cutoff Hour (AM IST)"
                    value={cutoffHour}
                    onChange={(v) => setCutoffHour(v ?? 4)}
                    min={0}
                    max={12}
                    description="Bills before this hour count toward the previous business day."
                  />
                </FormLayout>
              )}

              {step === 2 && (
                <FormLayout defaultOptionality="optional">
                  <RadioList label="GST Registration Type" value={gstType} onChange={setGstType}>
                    <RadioListItem
                      value="REGULAR"
                      label="Regular GST"
                      description="Charges CGST + SGST (5% / 18%) on tax invoices."
                    />
                    <RadioListItem
                      value="COMPOSITION"
                      label="Composition Scheme"
                      description="Issues Bill of Supply without collecting GST from guests."
                    />
                    <RadioListItem
                      value="UNREGISTERED"
                      label="Unregistered"
                      description="Issues simple Bills of Supply (₹0 tax)."
                    />
                  </RadioList>
                  <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                    <Selector
                      label="Tax Pricing Mode"
                      options={[
                        { value: 'EXCLUSIVE', label: 'Tax Exclusive (added on bill)' },
                        { value: 'INCLUSIVE', label: 'Tax Inclusive (inside price)' },
                      ]}
                      value={taxMode}
                      onChange={(v) => v && setTaxMode(v)}
                    />
                    <Selector
                      label="Round-Off Mode"
                      options={[
                        { value: 'NEAREST_WHOLE', label: 'Nearest Rupee (₹1)' },
                        { value: 'NEAREST_HALF', label: 'Nearest ₹0.50' },
                        { value: 'NONE', label: 'Exact Paise' },
                      ]}
                      value={roundOff}
                      onChange={(v) => v && setRoundOff(v)}
                    />
                  </Grid>
                  <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                    <TextInput
                      label="Invoice Number Template"
                      ref={fieldRefs.invoiceTemplate}
                      isRequired
                      value={invoiceTemplate}
                      onChange={setInvoiceTemplate}
                      status={currentErrors.invoiceTemplate ? { type: 'error', message: currentErrors.invoiceTemplate } : undefined}
                    />
                    <TextInput label="KOT Prefix" value={kotPrefix} onChange={setKotPrefix} />
                  </Grid>
                  <Switch
                    label="Require Manager Approval to cancel / void KOT items"
                    value={approvalForCancel}
                    onChange={setApprovalForCancel}
                    labelPosition="start"
                    labelSpacing="spread"
                  />
                  <Switch
                    label="Require Manager Approval for duplicate bill reprints"
                    value={approvalForReprint}
                    onChange={setApprovalForReprint}
                    labelPosition="start"
                    labelSpacing="spread"
                  />
                </FormLayout>
              )}

              {step === 3 && (
                <VStack gap={4}>
                  {outstanding.length > 0 && (
                    <Banner
                      status="error"
                      title={`${outstanding.length} step(s) need attention`}
                      collapsible={false}
                    >
                      <VStack gap={2}>
                        {outstanding.map((s) => (
                          <Text key={s.label} type="supporting">
                            <Text display="inline" type="supporting" weight="semibold">
                              {s.label}
                            </Text>
                            : {s.issues.join(' ')}
                          </Text>
                        ))}
                        <HStack gap={2}>
                          <Button
                            label={`Go to ${outstanding[0].label}`}
                            variant="secondary"
                            size="sm"
                            onClick={() => setStep(outstanding[0].index)}
                          />
                        </HStack>
                      </VStack>
                    </Banner>
                  )}
                  <MetadataList orientation="vertical">
                    <MetadataListItem label="Login Email">{user.email} (permanent)</MetadataListItem>
                    <MetadataListItem label="Password">{newPassword ? 'New password ready' : 'Unchanged'}</MetadataListItem>
                    <MetadataListItem label="Outlet">{tradeName} — {city}, {stateName} ({pincode || '—'})</MetadataListItem>
                    <MetadataListItem label="GSTIN">{gstin || 'Unregistered / Optional'}</MetadataListItem>
                    <MetadataListItem label="Billing">{gstType} · {taxMode} · {invoiceTemplate}</MetadataListItem>
                    <MetadataListItem label="Manager Approval Safeguards">
                      {[approvalForCancel ? 'Void items' : null, approvalForReprint ? 'Duplicate reprints' : null].filter(Boolean).join(' · ') || 'None'}
                    </MetadataListItem>
                  </MetadataList>
                </VStack>
              )}
            </VStack>
          </Center>
        </LayoutContent>
      }
      footer={
        <LayoutFooter hasDivider>
          <HStack
            justify="center"
            width="100%"
            style={hasRail && !hasGuidance ? footerLean : undefined}
          >
            <HStack justify="between" vAlign="center" width="100%" maxWidth={MEASURE} gap={3}>
              <Text type="supporting" color="secondary">
                Step {step + 1} of {STEPS.length}
              </Text>
              <HStack gap={2}>
                <Button
                  label="Back"
                  variant="secondary"
                  isDisabled={step === 0 || submitting}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                />
                <Button
                  label={isLastStep ? 'Complete Setup & Open Dashboard' : 'Next'}
                  variant="primary"
                  isLoading={submitting}
                  onClick={goNext}
                />
              </HStack>
            </HStack>
          </HStack>
        </LayoutFooter>
      }
    />
  );
}
