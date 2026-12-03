import { ReceiptPreviewEntry } from '@/components/sales/receipt-preview-entry'
import { PageShell } from '@/components/layout/page-shell'

export default function ReceiptPreviewPage() {
  return (
    <PageShell
      area="admin"
      pageId="receiptPreview"
      backHref="/home/sales"
      mode="scroll"
    >
      <ReceiptPreviewEntry basePath="/home" />
    </PageShell>
  )
}
