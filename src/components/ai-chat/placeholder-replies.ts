import { routeTitle, type WebRouteId } from '@/lib/navigation';

export interface AiChatContext {
  route?: WebRouteId;
  outletName?: string | null;
  licenseStatus?: string | null;
  isAdmin?: boolean;
  isLogin?: boolean;
}

export function getSuggestedQuestions(ctx: AiChatContext): string[] {
  if (ctx.isLogin) {
    return [
      'How do I sign in to Rasava Cloud?',
      'How do I pair a billing station?',
      'I forgot my password — what should I do?',
    ];
  }

  if (ctx.isAdmin) {
    return [
      'How do I review expiring licenses?',
      'Where can I manage subscription plans?',
      'How do I check security & audit logs?',
    ];
  }

  switch (ctx.route) {
    case 'owner-menu':
      return [
        'How do I add a new menu item?',
        'How do variations and add-ons work?',
        'Can I schedule menu item availability?',
      ];
    case 'owner-floorplan':
      return [
        'How do I create tables in bulk?',
        'How do dining areas and sections work?',
        'Can I edit table capacity later?',
      ];
    case 'owner-staff':
      return [
        'How do I add a new staff account?',
        'Which roles are available for staff?',
        'How do I disable a staff login?',
      ];
    case 'owner-billing':
      return [
        'How do I update GST settings?',
        'Where can I preview the thermal receipt?',
        'What tax options are supported?',
      ];
    case 'owner-devices':
      return [
        'How do I pair a Master Station?',
        'What is a station link code?',
        'Why does my device show offline?',
      ];
    case 'owner-reports':
      return [
        'What sales metrics are tracked here?',
        'Can I export report data to CSV?',
        'How do I compare outlets?',
      ];
    case 'owner-license':
      return [
        'What happens during a grace period?',
        'How do I renew my subscription?',
        'Where can I see billing history?',
      ];
    default:
      return [
        ctx.outletName
          ? `What can I manage for ${ctx.outletName}?`
          : 'What can I manage in Rasava Cloud?',
        'How do I pair a billing station?',
        'How do I update my menu and GST settings?',
      ];
  }
}

export function getPlaceholderReply(question: string, ctx: AiChatContext): string {
  const q = question.toLowerCase();
  const outletLabel = ctx.outletName ? ` for ${ctx.outletName}` : '';
  const pageLabel = ctx.route ? routeTitle(ctx.route) : null;

  if (/\b(login|sign in|password|forgot|reset|access)\b/.test(q)) {
    return (
      'Placeholder answer: Sign in with your registered email and password on the login screen. ' +
      'If you cannot access your account or forgot your password, contact your outlet owner or Rasava support to trigger a reset. ' +
      '(Live AI is not connected yet.)'
    );
  }

  if (/\b(menu|item|dish|category|addon|add-on|variation|combo|price|schedule)\b/.test(q)) {
    return (
      `Placeholder answer: Open Outlet Menu${outletLabel} to organize categories and add items. ` +
      'Click any item to edit pricing, variations, add-on groups, combos, and availability schedules inside the item editor drawer.'
    );
  }

  if (/\b(table|floorplan|floor plan|area|section|seating|capacity|bulk)\b/.test(q)) {
    return (
      `Placeholder answer: In Areas & Tables${outletLabel}, create dining sections first (like Main Hall or Patio), ` +
      'then add individual tables or use the bulk table dialog to generate numbered tables with seating capacity in one step.'
    );
  }

  if (/\b(staff|employee|cashier|manager|waiter|role|account|disable)\b/.test(q)) {
    return (
      `Placeholder answer: Go to Staff Accounts${outletLabel} to invite team members, assign roles, update phone/contact details, ` +
      'or deactivate accounts when someone leaves. Changes sync with your paired billing stations.'
    );
  }

  if (/\b(gst|tax|billing|invoice|receipt|thermal|cgst|sgst|fssai)\b/.test(q)) {
    return (
      `Placeholder answer: Open Billing & GST Settings${outletLabel} to configure tax rates, GSTIN details, invoice prefixes, ` +
      'and footer notes. Use the live thermal receipt preview on the page to verify formatting before saving.'
    );
  }

  if (/\b(device|station|master|pair|pairing|link|code|offline|pos)\b/.test(q)) {
    return (
      `Placeholder answer: Visit Devices${outletLabel} to view your Master Station status and generate a pairing link code. ` +
      'Enter that code on the desktop POS app to securely connect the station to this outlet.'
    );
  }

  if (/\b(license|subscription|renew|grace|expire|expired|suspend|plan|invoice|billing history)\b/.test(q)) {
    const statusNote = ctx.licenseStatus
      ? ` Current license status: ${ctx.licenseStatus.replaceAll('_', ' ')}.`
      : '';
    return (
      `Placeholder answer: Check Subscription & Billing${outletLabel} to review your active plan, validity dates, and renewal steps.` +
      statusNote +
      ' During a grace period, please renew promptly to avoid billing interruptions.'
    );
  }

  if (/\b(report|analytics|sales|revenue|csv|export|compare|kpi|trend|chart)\b/.test(q)) {
    return (
      `Placeholder answer: Reports & Analytics${outletLabel} lets you inspect sales trends, category breakdowns, and outlet performance across date ranges. ` +
      'You can switch between detailed tabs and export supported tables as CSV.'
    );
  }

  if (/\b(inventory|recipe|stock|supplier|purchase|procurement)\b/.test(q)) {
    return (
      `Placeholder answer: Inventory & Recipes and Suppliers & Purchases${outletLabel} are listed in your sidebar navigation. ` +
      'Once those modules are enabled, you will be able to ask me for stock alerts and purchase summaries here.'
    );
  }

  if (/\b(audit|security|log|tenant)\b/.test(q) && ctx.isAdmin) {
    return (
      'Placeholder answer: Use Security & Audit Log to review platform actions, Tenants to inspect restaurant organizations, ' +
      'and Subscription Plans to manage available billing tiers.'
    );
  }

  if (/\b(hi|hello|hey|help|what can you do|who are you)\b/.test(q)) {
    return (
      `Hi! I'm the Rasava assistant preview${outletLabel}. ` +
      'Right now I return placeholder answers while live AI integration is pending. ' +
      'Try asking about your menu, tables, staff, GST settings, devices, reports, or subscription!'
    );
  }

  const locationHint = pageLabel ? ` You're currently on ${pageLabel}.` : '';
  return (
    `Placeholder answer for "${question.trim()}":${locationHint} ` +
    'I do not have live AI connected yet, so I cannot fetch real-time data. ' +
    'Try asking about menu setup, areas & tables, staff accounts, billing & GST, device pairing, reports, or your subscription.'
  );
}
