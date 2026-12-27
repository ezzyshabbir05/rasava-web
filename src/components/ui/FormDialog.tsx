import type { FormEvent, ReactNode } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader, type DialogPurpose } from '@astryxdesign/core/Dialog';
import { HStack, Layout, LayoutContent, LayoutFooter, VStack } from '@astryxdesign/core/Layout';

export interface FormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  width?: number | string;
  purpose?: DialogPurpose;
  isScrollable?: boolean;
  errorTitle?: string;
  errorMessage?: string | null;
  onDismissError?: () => void;
  footer?: ReactNode;
  cancelLabel?: string;
  submitLabel?: string;
  submitVariant?: 'primary' | 'destructive' | 'secondary';
  submitIcon?: ReactNode;
  isSubmitting?: boolean;
  isSubmitDisabled?: boolean;
  onSubmit?: () => void;
  children: ReactNode;
}

/**
 * Standardized modal form/confirmation dialog matching Rasava Orbit's FormDialog on Astryx.
 */
export function FormDialog({
  isOpen,
  onClose,
  title,
  subtitle,
  width = 460,
  purpose = 'form',
  isScrollable = true,
  errorTitle = 'Action Failed',
  errorMessage,
  onDismissError,
  footer,
  cancelLabel = 'Cancel',
  submitLabel = 'Save',
  submitVariant = 'primary',
  submitIcon,
  isSubmitting = false,
  isSubmitDisabled = false,
  onSubmit,
  children,
}: FormDialogProps) {
  const hasDefaultFooter = footer === undefined && Boolean(onSubmit);

  const resolvedFooter =
    footer !== undefined ? (
      footer
    ) : hasDefaultFooter ? (
      <HStack gap={2} justify="end" width="100%">
        <Button label={cancelLabel} variant="ghost" size="md" onClick={onClose} />
        <Button
          type="submit"
          label={submitLabel}
          variant={submitVariant}
          size="md"
          icon={submitIcon}
          isLoading={isSubmitting}
          isDisabled={isSubmitDisabled}
        />
      </HStack>
    ) : null;

  const layoutNode = (
    <Layout
      height="auto"
      header={
        <DialogHeader
          title={title}
          subtitle={subtitle}
          onOpenChange={(open) => !open && onClose()}
          hasDivider
        />
      }
      content={
        <LayoutContent padding={4} isScrollable={isScrollable}>
          <VStack gap={3} width="100%">
            {errorMessage && (
              <Banner
                status="error"
                title={errorTitle}
                description={errorMessage}
                onDismiss={onDismissError}
              />
            )}
            {children}
          </VStack>
        </LayoutContent>
      }
      footer={
        resolvedFooter ? (
          <LayoutFooter padding={4} hasDivider>
            {resolvedFooter}
          </LayoutFooter>
        ) : undefined
      }
    />
  );

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      purpose={purpose}
      width={width}
    >
      {hasDefaultFooter ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!isSubmitting && !isSubmitDisabled) onSubmit?.();
          }}
        >
          {layoutNode}
        </form>
      ) : (
        layoutNode
      )}
    </Dialog>
  );
}
