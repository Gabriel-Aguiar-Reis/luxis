'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Receipt, Plus, ArrowLeft, Eye } from 'lucide-react'
import { SaleConfirmationCard } from '@/components/sales/sale-confirmation-card'
import { PDFDownloadButton } from '@/components/sales/pdf-download-button'
import { PageShell } from '@/components/layout/page-shell'
import { useGetSales } from '@/hooks/use-sales'
import { useRouter } from '@/lib/i18n/navigation'
import { PhoneNumberUtil } from 'google-libphonenumber'

export default function SaleConfirmationPage() {
  const t = useTranslations('SaleConfirmation')
  const router = useRouter()
  const searchParams = useSearchParams()
  const [saleId, setSaleId] = useState<string | null>(null)

  const phoneUtil = PhoneNumberUtil.getInstance()

  // Hook deve estar sempre no topo, antes de qualquer return condicional
  const { data: sales } = useGetSales()

  useEffect(() => {
    const id = searchParams.get('saleId')
    if (!id) {
      router.push('/my-space/sales')
    } else {
      setSaleId(id)
    }
  }, [searchParams, router])

  const handleNewSale = () => {
    router.push('/my-space/sales/create')
  }

  const handleGoBack = () => {
    router.push('/my-space/sales')
  }

  const handlePreview = () => {
    router.push(`/my-space/sales/receipt-preview?saleId=${saleId}`)
  }

  if (!saleId) {
    return null
  }

  const sale = sales?.find((s) => s.id === saleId)

  return (
    <PageShell
      area="reseller"
      pageId="saleConfirmation"
      backHref="/my-space/sales"
      mode="scroll"
    >
      <div className="flex flex-1 flex-col items-center gap-6 p-4 md:justify-center md:p-6">
        <div className="w-full max-w-4xl space-y-6">
          {/* Card de resumo da venda */}
          <SaleConfirmationCard sale={sale} phoneUtil={phoneUtil} />

          {/* Botões de ação */}
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-4">
            <Button
              onClick={handleNewSale}
              variant="default"
              size="lg"
              className="h-11 w-full sm:h-9 sm:w-auto sm:min-w-[200px]"
            >
              <Plus className="mr-2 h-5 w-5" />
              {t('createNewSale')}
            </Button>

            <Button
              onClick={handlePreview}
              variant="outline"
              size="lg"
              className="h-11 w-full sm:h-9 sm:w-auto sm:min-w-[200px]"
            >
              <Eye className="mr-2 h-5 w-5" />
              {t('previewReceipt')}
            </Button>

            {sale ? (
              <PDFDownloadButton sale={sale} phoneUtil={phoneUtil} />
            ) : (
              <Button
                variant="outline"
                size="lg"
                className="h-11 w-full sm:h-9 sm:w-auto sm:min-w-[200px]"
                disabled
              >
                <Receipt className="mr-2 h-5 w-5" />
                {t('issueSaleSummary')}
              </Button>
            )}

            <Button
              onClick={handleGoBack}
              variant="secondary"
              size="lg"
              className="h-11 w-full sm:h-9 sm:w-auto sm:min-w-[200px]"
            >
              <ArrowLeft className="mr-2 h-5 w-5" />
              {t('back')}
            </Button>
          </div>
        </div>
      </div>
    </PageShell>
  )
}
