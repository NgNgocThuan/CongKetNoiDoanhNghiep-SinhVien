import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, CheckCircle2, Landmark, Mail } from 'lucide-react'
import { http, publicHttp } from '@/lib/http'
import { toast } from '@/lib/toast'
import ContactVerification from './ContactVerification'
import { Badge, LoadingError, Notice } from './ui'
import { errorText } from './messages'
import { DocumentPreview } from './DocumentPreview'

interface VerificationStatus {
  company_name?: string
  tax_code?: string
  legal_representative?: string
  business_address?: string
  email_otp_verified: boolean
  verification_status: string
  license_file_id?: number
  rejection_reason?: string
  bank_verification_status?: string
  bank_order_code?: string
  bank_checkout_url?: string
  bank_qr_payload?: string
  bank_counter_account_name?: string
  bank_counter_account_number?: string
  bank_verified_at?: string
  bank_verification_note?: string
}

export function CompanyVerificationFlow({ token, revision = 0 }: { token?: string; revision?: number }) {
  const client = useQueryClient()
  useEffect(() => {
    if (revision > 0) {
      void client.invalidateQueries({ queryKey: ['freelancer', 'company-verification-status'] })
    }
  }, [revision, client])
  const query = useQuery<VerificationStatus>({
    queryKey: ['freelancer', 'company-verification-status', token ? 'onboarding' : 'workspace'],
    queryFn: async () => (await (token ? publicHttp : http).get('/company/verification/status', token ? { headers: { Authorization: `Bearer ${token}` } } : {})).data,
    refetchInterval: 10000,
  })
  return <>
    <LoadingError query={query} />
    {query.data && <VerificationForm token={token} status={query.data} refresh={() => client.invalidateQueries({ queryKey: ['freelancer'] })} />}
  </>
}

function VerificationForm({ status, refresh, token }: { token?: string; status: VerificationStatus; refresh: () => Promise<unknown> }) {
  const [file, setFile] = useState<File | null>(null)
  const [editingStep1, setEditingStep1] = useState(false)
  const [step1CompanyName, setStep1CompanyName] = useState(status.company_name ?? '')
  const [step1TaxCode, setStep1TaxCode] = useState(status.tax_code ?? '')
  const [step1Address, setStep1Address] = useState(status.business_address ?? '')
  const verified = status.verification_status === 'VERIFIED'
  const pending = status.verification_status === 'PENDING' && Boolean(status.license_file_id)
  const bankVerified = status.bank_verification_status === 'VERIFIED'
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {}
  const clientApi = token ? publicHttp : http

  const updateStep1 = useMutation({
    mutationFn: async () => (await clientApi.patch(
      '/company/verification/registration-info',
      {
        company_name: step1CompanyName,
        tax_code: step1TaxCode,
        address: step1Address || null,
      },
      authHeaders,
    )).data,
    onSuccess: async () => {
      toast.success('Đã cập nhật thông tin đăng ký Bước 1.')
      setEditingStep1(false)
      await refresh()
    },
    onError: (error: unknown) => toast.error(errorText(error)),
  })

  const createBankOrder = useMutation({
    mutationFn: async () => (await clientApi.post('/company/verification/bank-payment-order', {}, authHeaders)).data,
    onSuccess: async () => {
      toast.success('Đã tạo mã chuyển khoản 2.000đ qua payOS.')
      await refresh()
    },
    onError: (error: unknown) => toast.error(errorText(error)),
  })

  const checkBankOrder = useMutation({
    mutationFn: async () => (await clientApi.post('/company/verification/check-bank-payment', {}, authHeaders)).data,
    onSuccess: async (res: { bank_verification_status?: string; bank_verification_note?: string }) => {
      if (res?.bank_verification_status === 'VERIFIED') {
        toast.success(res.bank_verification_note || 'Xác thực tài khoản ngân hàng công ty thành công!')
      } else {
        toast.info(res?.bank_verification_note || 'Đã kiểm tra trạng thái giao dịch.')
      }
      await refresh()
    },
    onError: (error: unknown) => toast.error(errorText(error)),
  })
  const submit = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      if (!file) throw new Error('Vui lòng chọn giấy phép kinh doanh.')
      const body = new FormData(form)
      body.set('license_file', file)
      return (token ? publicHttp : http).post('/company/verification/submit-legal-docs', body, token ? { headers: { Authorization: `Bearer ${token}` } } : {})
    },
    onSuccess: async () => { toast.success('Đã gửi hồ sơ. Bạn sẽ nhận được thông báo khi có kết quả.'); await refresh() },
    onError: (error: unknown) => toast.error(errorText(error)),
  })
  return <div className="fl-verification">
    <Notice>Xác minh gồm pháp nhân và quyền đại diện tuyển dụng. Không bắt buộc ký MOU. Email Gmail vẫn được chấp nhận; tên miền riêng không tự động được duyệt. Trước khi được xác minh, bạn chỉ hoàn thiện hồ sơ và soạn tin nháp.</Notice>
    <ol className="fl-verification-steps" aria-label="Tiến trình xác minh doanh nghiệp">
      <li aria-current={!status.email_otp_verified ? 'step' : undefined} className={status.email_otp_verified ? 'done' : ''}>
        {status.email_otp_verified ? <CheckCircle2 size={22} /> : <Mail size={22} />}<div><strong>1. Xác minh email</strong><span>{status.email_otp_verified ? 'Đã hoàn tất' : 'Xác nhận hộp thư liên hệ'}</span></div>
      </li>
      <li aria-current={status.email_otp_verified && !verified && !pending ? 'step' : undefined} className={verified || pending ? 'done' : ''}>
        {verified || pending ? <CheckCircle2 size={22} /> : <Building2 size={22} />}<div><strong>2. Hồ sơ doanh nghiệp</strong><span>{verified ? 'Đã được duyệt' : pending ? 'Đã nộp · Chờ thẩm định' : 'Mã số thuế và giấy phép kinh doanh'}</span></div>
      </li>
      <li aria-current={(verified || pending) && !bankVerified ? 'step' : undefined} className={bankVerified ? 'done' : ''}>
        {bankVerified ? <CheckCircle2 size={22} /> : <Landmark size={22} />}<div><strong>3. Chuyển khoản 2.000đ (payOS)</strong><span>{bankVerified ? 'Đã khớp tài khoản công ty' : status.bank_verification_status === 'PENDING' ? 'Đang chờ chuyển khoản' : 'Xác thực ngân hàng doanh nghiệp'}</span></div>
      </li>
    </ol>
    <ContactVerification token={token} />
    {status.rejection_reason && <Notice danger>Lý do cần bổ sung: {status.rejection_reason}</Notice>}
    {verified || pending ? <section className="fl-verification-summary">
      <Badge value={verified ? 'VERIFIED' : 'PENDING_REVIEW'} />
      <h3>{verified ? 'Doanh nghiệp đã được xác minh' : 'Hồ sơ đã được tiếp nhận'}</h3>
      <p>{status.company_name} · MST {status.tax_code}</p>
      <p>{verified ? 'Bạn có thể đăng tin tuyển dụng và tạo dự án trong hạn mức được cấp.' : 'Nhà trường đang đối chiếu giấy phép kinh doanh. Kết quả sẽ hiển thị tại đây; bạn không cần nộp lại.'}</p>
    </section> : <>
      <section className="fl-verification-summary" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <strong>Thông tin đã đăng ký ở Bước 1:</strong>{' '}
            <span>{status.company_name || '—'} · MST <code>{status.tax_code || '—'}</code></span>
          </div>
          <button
            type="button"
            className="fl-button secondary"
            onClick={() => {
              if (!editingStep1) {
                setStep1CompanyName(status.company_name ?? '')
                setStep1TaxCode(status.tax_code ?? '')
                setStep1Address(status.business_address ?? '')
              }
              setEditingStep1(!editingStep1)
            }}
          >
            {editingStep1 ? 'Đóng chỉnh sửa Bước 1' : '← Quay lại Bước 1 sửa thông tin'}
          </button>
        </div>
        {editingStep1 && (
          <form
            style={{ marginTop: 12 }}
            onSubmit={event => {
              event.preventDefault()
              updateStep1.mutate()
            }}
          >
            <div className="fl-form-grid">
              <label>
                Mã số thuế (10 hoặc 13 số)
                <input
                  value={step1TaxCode}
                  onChange={e => setStep1TaxCode(e.target.value)}
                  required
                  pattern="[0-9]{10}(-?[0-9]{3})?"
                  maxLength={14}
                  placeholder="VD: 0101248141"
                />
              </label>
              <label className="fl-wide">
                Tên doanh nghiệp
                <input
                  value={step1CompanyName}
                  onChange={e => setStep1CompanyName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={255}
                />
              </label>
              <label className="fl-wide">
                Địa chỉ trụ sở
                <input
                  value={step1Address}
                  onChange={e => setStep1Address(e.target.value)}
                  maxLength={255}
                />
              </label>
            </div>
            {updateStep1.isError && <Notice danger>{errorText(updateStep1.error)}</Notice>}
            <div className="fl-actions" style={{ marginTop: 12 }}>
              <button type="submit" className="fl-button" disabled={updateStep1.isPending}>
                {updateStep1.isPending ? 'Đang lưu…' : 'Lưu thông tin Bước 1'}
              </button>
            </div>
          </form>
        )}
      </section>
      <form
        onSubmit={event => { event.preventDefault(); submit.mutate(event.currentTarget) }}
      >
      {!status.email_otp_verified && <Notice>Hoàn tất xác minh email ở bước 1 để nộp hồ sơ.</Notice>}
      <fieldset disabled={!status.email_otp_verified || submit.isPending} className="fl-verification-fields">
        <legend>Thông tin trên giấy phép kinh doanh</legend>
        <label>Tư cách đăng ký<select name="applicant_capacity" required><option value="LEGAL_REPRESENTATIVE">Người đại diện pháp luật</option><option value="AUTHORIZED_RECRUITER">Người được ủy quyền tuyển dụng</option></select></label>
        <div className="fl-form-grid">
          <label>Họ tên người đăng ký<input name="applicant_name" required minLength={2} maxLength={100} /></label>
          <label>Chức vụ<input name="applicant_position" required minLength={2} maxLength={100} /></label>
          <label>Số điện thoại liên hệ<input name="applicant_phone" required minLength={8} maxLength={20} type="tel" /></label>
        </div>
        <Notice>Nếu là người đại diện pháp luật: cung cấp bằng chứng để nhà trường đối chiếu danh tính với người đại diện trên đăng ký doanh nghiệp. Nếu được ủy quyền: giấy giới thiệu/ủy quyền cần ghi tên, email và phạm vi tuyển dụng. Nhà trường sẽ xác nhận qua đầu mối độc lập; giấy tờ hoặc email tên miền riêng không phải căn cứ duy nhất. Chỉ người nộp và admin có thẩm quyền được truy cập tài liệu.</Notice>
        <label className="fl-upload-area">Bằng chứng danh tính / quyền đại diện tuyển dụng<input name="authority_file" type="file" required accept=".pdf,.jpg,.jpeg,.png" /><span>Chọn tệp PDF, JPG hoặc PNG, tối đa 10 MB. Có thể được yêu cầu bổ sung hoặc xác nhận trực tiếp.</span></label>
        <div className="fl-form-grid">
          <label>Mã số thuế<input key={`tax-${status.tax_code ?? ''}`} name="tax_code" required pattern="[0-9]{10}(-?[0-9]{3})?" maxLength={14} defaultValue={status.tax_code} placeholder="10 số hoặc mã chi nhánh 13 số" /></label>
          <label>Người đại diện pháp luật<input name="legal_representative" required maxLength={100} defaultValue={status.legal_representative} autoComplete="name" /></label>
          <label className="fl-wide">Tên doanh nghiệp<input key={`name-${status.company_name ?? ''}`} name="company_name" required maxLength={255} defaultValue={status.company_name} autoComplete="organization" /></label>
          <label className="fl-wide">Địa chỉ trụ sở<input key={`addr-${status.business_address ?? ''}`} name="business_address" required maxLength={255} defaultValue={status.business_address} autoComplete="street-address" /></label>
        </div>
        <label className="fl-upload-area">Giấy phép kinh doanh
          <span>PDF, JPG hoặc PNG · Tối đa 10 MB · Chụp rõ toàn bộ nội dung</span>
          <input type="file" name="license_file" required accept=".pdf,.jpg,.jpeg,.png" onChange={event => {
            const selected = event.target.files?.[0] ?? null
            if (selected && (selected.size > 10 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png'].includes(selected.type))) {
              toast.error('Chọn tệp PDF, JPG hoặc PNG không quá 10 MB.'); event.target.value = ''; setFile(null); return
            }
            setFile(selected)
          }} />
        </label>
        <DocumentPreview file={file} />
        {submit.isError && <Notice danger>{errorText(submit.error)}</Notice>}
        <div className="fl-actions"><button type="submit" className="fl-button" disabled={!file || submit.isPending}>{submit.isPending ? 'Đang gửi hồ sơ…' : 'Gửi hồ sơ để xét duyệt'}</button></div>
      </fieldset>
    </form></>}

    {(verified || pending) && (
      <section className="fl-verification-summary" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Bước 3 (Bắt buộc): Chuyển khoản xác thực 2.000đ qua payOS</h3>
          <Badge value={status.bank_verification_status || 'PENDING'} />
        </div>
        <p style={{ marginTop: 8 }}>
          <strong>Bắt buộc</strong> chuyển khoản <strong>2.000đ</strong> từ <strong>tài khoản ngân hàng đứng tên công ty</strong> ({status.company_name || 'doanh nghiệp'}) vào payOS của hệ thống trước khi Admin phê duyệt kích hoạt tài khoản.
        </p>

        {status.bank_verification_note && (
          <Notice danger={status.bank_verification_status === 'NAME_MISMATCH'}>
            {status.bank_verification_note}
          </Notice>
        )}
        {status.bank_verification_status === 'NAME_MISMATCH' && (
          <p style={{ marginTop: 8 }}>
            Hồ sơ đã được chuyển tới hàng đợi Admin xét duyệt (kèm cảnh báo tên tài khoản ở trên). Nếu muốn khớp tự động, bạn vẫn có thể tạo mã QR mới để chuyển từ tài khoản công ty.
          </p>
        )}

        {bankVerified ? (
          <p style={{ marginTop: 8 }}>
            Tài khoản nguồn đã khớp: <strong>{status.bank_counter_account_name}</strong>
            {status.bank_counter_account_number ? ` (${status.bank_counter_account_number})` : ''}.
          </p>
        ) : status.bank_verification_status === 'NEEDS_REVIEW' ? (
          <p style={{ marginTop: 8 }}>
            Hệ thống đã ghi nhận giao dịch <strong>2.000đ</strong> (Mã đơn <strong>{status.bank_order_code}</strong>) và chuyển sang Admin đối chiếu thêm — bạn không cần chuyển khoản lại.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {status.bank_checkout_url && status.bank_verification_status === 'PENDING' ? (
              <>
                <p style={{ margin: 0 }}>
                  Mã đơn payOS: <strong>{status.bank_order_code}</strong> · Số tiền: <strong>2.000đ</strong>
                </p>
                <div className="fl-actions" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a
                    href={status.bank_checkout_url}
                    target="_blank"
                    rel="noreferrer"
                    className="fl-button"
                  >
                    Mở trang thanh toán / QR payOS →
                  </a>
                  <button
                    type="button"
                    className="fl-button secondary"
                    disabled={checkBankOrder.isPending}
                    onClick={() => checkBankOrder.mutate()}
                  >
                    {checkBankOrder.isPending ? 'Đang kiểm tra…' : 'Tôi đã chuyển khoản · Kiểm tra ngay'}
                  </button>
                </div>
              </>
            ) : (
              <div className="fl-actions">
                <button
                  type="button"
                  className="fl-button"
                  disabled={createBankOrder.isPending}
                  onClick={() => createBankOrder.mutate()}
                >
                  {createBankOrder.isPending
                    ? 'Đang tạo mã QR payOS…'
                    : status.bank_verification_status === 'NAME_MISMATCH'
                      ? 'Tạo mã QR mới chuyển lại 2.000đ (payOS)'
                      : 'Tạo mã QR chuyển khoản 2.000đ (payOS)'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    )}
  </div>
}
