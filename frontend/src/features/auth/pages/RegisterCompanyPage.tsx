import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building,
  Clock,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react'
import { authApi } from '../api/auth.api'
import { toApiError } from '@/lib/api-error'
import { publicHttp } from '@/lib/http'
import { unwrap } from '@/features/freelancer/api'
import { CompanyVerificationFlow } from '@/features/freelancer/CompanyVerificationFlow'
import { RegistrationConsent, TERMS_VERSION, RegisterTermsModal } from '@/features/freelancer/RegisterTermsModal'

const schema = z.object({
  email: z.string().trim().email('Vui lòng nhập địa chỉ email hợp lệ.'),
  password: z.string().min(8, 'Mật khẩu khởi tạo cần tối thiểu 8 ký tự.').max(128),
  company_name: z.string().trim().min(1, 'Vui lòng nhập tên công ty đầy đủ theo ĐKKD.').max(255),
  tax_code: z
    .string()
    .trim()
    .regex(/^[0-9]{10}(-?[0-9]{3})?$/, 'Mã số thuế phải gồm 10 chữ số hoặc 13 chữ số chi nhánh (VD: 0101248141).'),
  website: z.string().trim().url('Website phải là URL hợp lệ (ví dụ: https://company.com)').optional().or(z.literal('')),
  address: z.string().trim().max(255).optional().or(z.literal('')),
  contact_name: z.string().trim().max(100).optional().or(z.literal('')),
  contact_phone: z.string().trim().max(20).optional().or(z.literal('')),
  terms: z.boolean().refine(val => val === true, 'Bạn cần đồng ý với cam kết pháp nhân để tiếp tục.'),
})

type FormFields = z.infer<typeof schema>

export default function RegisterCompanyPage() {
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [policyTab, setPolicyTab] = useState<'terms' | 'privacy'>('privacy')
  const [done, setDone] = useState(false)
  const [onboardingToken, setOnboardingToken] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [registeredCompanyName, setRegisteredCompanyName] = useState('')
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [profileRevision, setProfileRevision] = useState(0)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormFields>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      company_name: '',
      tax_code: '',
      website: '',
      address: '',
      contact_name: '',
      contact_phone: '',
      terms: false,
    },
  })

  const onSubmit = async (values: FormFields) => {
    setError('')
    try {
      if (onboardingToken) {
        await publicHttp.patch(
          '/company/verification/registration-info',
          {
            company_name: values.company_name,
            tax_code: values.tax_code,
            address: values.address || null,
            website: values.website || null,
            contact_name: values.contact_name || null,
            contact_phone: values.contact_phone || null,
          },
          { headers: { Authorization: `Bearer ${onboardingToken}` } },
        )
        setRegisteredCompanyName(values.company_name)
        setProfileRevision(prev => prev + 1)
        setDone(true)
        return
      }
      await authApi.registerCompany({
        terms_acceptance: { accepted: values.terms, version: TERMS_VERSION },
        email: values.email,
        password: values.password,
        company_name: values.company_name,
        tax_code: values.tax_code,
        industry_id: null,
        address: values.address || null,
        website: values.website || null,
        contact_name: values.contact_name || null,
        contact_phone: values.contact_phone || null,
      })
      setRegisteredEmail(values.email)
      setRegisteredCompanyName(values.company_name)
      try {
        const tokenRes = unwrap((await publicHttp.post('/auth/onboarding-token', { email: values.email, password: values.password })).data)
        if (tokenRes?.access_token) {
          setOnboardingToken(String(tokenRes.access_token))
        }
      } catch {
        // Fallback: hiển thị màn hình hướng dẫn vào /onboarding
      }
      setDone(true)
    } catch (err: unknown) {
      setError(toApiError(err).message)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8FF] text-[#131B2E] flex flex-col justify-between">
      {/* TOP HEADER TỐI GIẢN */}
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-50 px-6 lg:px-12 py-3.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#00288E] flex items-center justify-center text-white shadow-sm ring-2 ring-blue-100">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-lg tracking-tight text-[#00288E]">Student Connect</span>
              <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-[#006A63] border border-teal-200">
                Kênh Đối tác
              </span>
            </div>
            <p className="text-xs text-[#444653] m-0">Cổng kết nối Thực tập &amp; Tuyển dụng Đại học 3 Bên</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="hidden md:flex items-center text-xs text-[#444653] space-x-1.5 border-r border-[#E2E8F0] pr-4">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Xác thực pháp lý &amp; Ký kết hợp tác MOU</span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center space-x-2 text-sm font-medium text-[#00288E] hover:text-[#001E6C] transition-colors px-4 py-2 rounded-full hover:bg-blue-50 border border-transparent hover:border-blue-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Đăng nhập</span>
          </Link>
        </div>
      </header>

      {/* NỘI DUNG CHÍNH */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {onboardingToken && (
          /* ============================================================ */
          /* BƯỚC 2 & 3 LIỀN MẠCH: GIỮ NGUYÊN STATE KHI QUAY LẠI BƯỚC 1   */
          /* ============================================================ */
          <div className={done ? 'max-w-4xl mx-auto my-4 space-y-6' : 'hidden'}>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
                    ✓ Bước 1: Đã tạo tài khoản ({registeredCompanyName})
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-[#131B2E] m-0">
                    Tiếp tục hoàn thiện hồ sơ doanh nghiệp
                  </h1>
                  <p className="text-xs text-[#444653] mt-1 mb-0">
                    Thực hiện lần lượt Bước 2 (Xác minh Email OTP &amp; GPKD) và Bước 3 (Chuyển khoản 2.000đ qua payOS) ngay tại đây.
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      reset(getValues())
                      setDone(false)
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#006A63] hover:text-[#00544E] bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-full border border-teal-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Quay lại Bước 1 sửa thông tin
                  </button>
                  <Link
                    to="/login"
                    className="text-xs font-semibold text-[#00288E] hover:underline"
                  >
                    Lưu &amp; quay lại Đăng nhập
                  </Link>
                </div>
              </div>
              <CompanyVerificationFlow token={onboardingToken} revision={profileRevision} />
            </div>
          </div>
        )}
        {done && onboardingToken ? null : done ? (
          /* ============================================================ */
          /* FALLBACK KHI KHÔNG TỰ MỞ ĐƯỢC PHIÊN ONBOARDING              */
          /* ============================================================ */
          <div className="max-w-2xl mx-auto my-8 animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-white rounded-3xl border border-[#E2E8F0] p-8 sm:p-12 shadow-sm text-center">
              <div className="w-20 h-20 rounded-full bg-amber-50 border-4 border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-6 shadow-xs animate-bounce">
                <Clock className="w-10 h-10 text-amber-600" />
              </div>

              <div className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706] border border-amber-300 mb-4">
                <span className="w-2 h-2 rounded-full bg-amber-500 mr-2 animate-ping" />
                PENDING_APPROVAL
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#131B2E] tracking-tight m-0">
                Đã tạo tài khoản — Tiếp tục xác minh hồ sơ
              </h1>

              <p className="mt-3 text-sm text-[#444653] max-w-lg mx-auto leading-relaxed">
                Tài khoản của doanh nghiệp{' '}
                <strong className="text-[#131B2E]">{registeredCompanyName}</strong> đã được tạo. Vui lòng tiếp tục hoàn thiện Bước 2 (Email OTP &amp; GPKD) và Bước 3 (Chuyển khoản 2.000đ qua payOS).
              </p>

              <div className="my-6 p-5 rounded-2xl bg-[#FAF8FF] border border-[#E2E8F0] text-left max-w-md mx-auto space-y-2.5 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-gray-200">
                  <span className="text-gray-500">Email quản trị:</span>
                  <span className="font-semibold text-[#131B2E]">{registeredEmail}</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-gray-500">Thời gian duyệt dự kiến:</span>
                  <span className="font-semibold text-amber-700">24 - 48 giờ làm việc</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/onboarding"
                  className="w-full sm:w-auto px-8 py-3 rounded-full bg-[#006A63] hover:bg-[#00544E] text-white font-medium text-sm transition-all shadow-sm"
                >
                  Hoàn thiện hồ sơ doanh nghiệp →
                </Link>
                <Link
                  to="/login"
                  className="w-full sm:w-auto px-8 py-3 rounded-full bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#131B2E] font-medium text-sm transition-all"
                >
                  Quay về trang Đăng nhập
                </Link>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================ */
          /* MÀN HÌNH BIỂU MẪU ĐĂNG KÝ DOANH NGHIỆP 2 CỘT (STITCH A02)    */
          /* ============================================================ */
          <div className="space-y-6">
            {/* Header Tiêu đề */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div>
                <div className="inline-flex items-center space-x-2 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-[#00288E] mb-2 border border-blue-100">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00288E]" />
                  <span>Thủ tục tiếp nhận Doanh nghiệp • Học kỳ 2025</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#131B2E] tracking-tight m-0">
                  Đăng ký Tài khoản Doanh nghiệp Đối tác
                </h1>
                <p className="text-xs sm:text-sm text-[#444653] mt-1.5 mb-0">
                  Thiết lập tài khoản tuyển dụng chính thức để tiếp cận nguồn sinh viên được Nhà trường chứng thực và bảo trợ.
                </p>
              </div>

            </div>

            {/* Error Banner nếu API trả lỗi */}
            {onboardingToken && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#00288E] flex flex-wrap items-center justify-between gap-3">
                <span>
                  Đang chỉnh sửa thông tin Bước 1 cho tài khoản <strong>{registeredEmail}</strong> (email &amp; mật khẩu giữ nguyên).
                </span>
                <button
                  type="button"
                  onClick={() => setDone(true)}
                  className="inline-flex items-center gap-1 font-semibold text-[#00288E] bg-white border border-blue-200 px-3 py-1.5 rounded-full hover:bg-blue-100 cursor-pointer"
                >
                  Quay lại Bước 2 &amp; 3
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {error && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-3">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold block mb-0.5">Đăng ký chưa thành công:</span>
                  <span>{error}</span>
                </div>
              </div>
            )}

            {/* Grid Layout 2 Cột */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* CỘT TRÁI (8 COLS ~ 70%): FORM ĐIỀN THÔNG TIN */}
              <section className="lg:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-sm">
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-8" noValidate>
                  {/* PHẦN 1: THÔNG TIN TÀI KHOẢN & PHÁP NHÂN BẮT BUỘC */}
                  <div>
                    <div className="flex items-center justify-between pb-3 mb-5 border-b border-[#E2E8F0]">
                      <div className="flex items-center space-x-2.5">
                        <span className="w-7 h-7 rounded-lg bg-blue-100 text-[#00288E] flex items-center justify-center font-bold text-xs">
                          1
                        </span>
                        <h2 className="text-base font-bold text-[#131B2E] m-0">Thông tin Bắt buộc &amp; Tài khoản</h2>
                      </div>
                      <span className="text-xs text-rose-500 font-medium">* Các trường có dấu hoa thị là bắt buộc</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {/* Email doanh nghiệp */}
                      <div>
                        <label htmlFor="company-email" className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Email Doanh nghiệp tuyển dụng <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Mail className="w-4 h-4" />
                          </div>
                          <input
                            id="company-email"
                            type="email"
                            autoComplete="username"
                            readOnly={Boolean(onboardingToken)}
                            placeholder="hr@domain-company.com"
                            className={`w-full pl-10 pr-3.5 py-2.5 ${onboardingToken ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white text-[#131B2E]'} border ${
                              errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-[#E2E8F0]'
                            } rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all`}
                            {...register('email')}
                          />
                        </div>
                        {errors.email ? (
                          <p className="text-[11px] text-red-600 mt-1 m-0">{errors.email.message}</p>
                        ) : (
                          <p className="text-[11px] text-[#444653] mt-1 m-0">Nên sử dụng email tên miền công ty để được duyệt nhanh hơn.</p>
                        )}
                      </div>

                      {/* Mật khẩu khởi tạo */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label htmlFor="company-password" className="block text-xs font-semibold text-[#131B2E]">
                            Mật khẩu khởi tạo <span className="text-rose-500">*</span>
                          </label>
                          <span className="text-[11px] text-slate-400">Tối thiểu 8 ký tự</span>
                        </div>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Lock className="w-4 h-4" />
                          </div>
                          <input
                            id="company-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            readOnly={Boolean(onboardingToken)}
                            placeholder="Nhập mật khẩu an toàn"
                            className={`w-full pl-10 pr-10 py-2.5 ${onboardingToken ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white text-[#131B2E]'} border ${
                              errors.password ? 'border-rose-400 bg-rose-50/20' : 'border-[#E2E8F0]'
                            } rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all`}
                            {...register('password')}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        {errors.password && (
                          <p className="text-[11px] text-red-600 mt-1 m-0">{errors.password.message}</p>
                        )}
                      </div>

                      {/* Tên công ty đầy đủ */}
                      <div>
                        <label htmlFor="company-name" className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Tên công ty đầy đủ (theo Giấy phép ĐKKD) <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Building className="w-4 h-4" />
                          </div>
                          <input
                            id="company-name"
                            type="text"
                            placeholder="VD: Công ty TNHH Phần mềm FPT"
                            className={`w-full pl-10 pr-3.5 py-2.5 bg-white border ${
                              errors.company_name ? 'border-rose-400 bg-rose-50/20' : 'border-[#E2E8F0]'
                            } rounded-xl text-sm text-[#131B2E] focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all`}
                            {...register('company_name')}
                          />
                        </div>
                        {errors.company_name && (
                          <p className="text-[11px] text-red-600 mt-1 m-0">{errors.company_name.message}</p>
                        )}
                      </div>

                      {/* Mã số thuế doanh nghiệp */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label htmlFor="tax-code" className="block text-xs font-semibold text-[#131B2E]">
                            Mã số thuế doanh nghiệp (MST) <span className="text-rose-500">*</span>
                          </label>
                          <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                            Cơ sở đối soát tự động
                          </span>
                        </div>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Building className="w-4 h-4" />
                          </div>
                          <input
                            id="tax-code"
                            type="text"
                            placeholder="VD: 0101248141"
                            className={`w-full pl-10 pr-3.5 py-2.5 bg-white border ${
                              errors.tax_code ? 'border-rose-400 bg-rose-50/20' : 'border-[#E2E8F0]'
                            } rounded-xl text-sm text-[#131B2E] font-mono focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all`}
                            {...register('tax_code')}
                          />
                        </div>
                        {errors.tax_code ? (
                          <p className="text-[11px] text-red-600 mt-1 m-0">{errors.tax_code.message}</p>
                        ) : (
                          <p className="text-[11px] text-[#444653] mt-1 m-0">Nhà trường sẽ tra cứu MST này trên Cổng thông tin Quốc gia về ĐKKD.</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* PHẦN 2: THÔNG TIN HỒ SƠ MỞ RỘNG (TÙY CHỌN) */}
                  <div>
                    <div className="flex items-center justify-between pb-3 mb-5 border-b border-[#E2E8F0]">
                      <div className="flex items-center space-x-2.5">
                        <span className="w-7 h-7 rounded-lg bg-teal-100 text-[#006A63] flex items-center justify-center font-bold text-xs">
                          2
                        </span>
                        <h2 className="text-base font-bold text-[#131B2E] m-0">
                          Thông tin Hồ sơ Mở rộng &amp; Liên hệ
                        </h2>
                      </div>
                      <span className="text-xs text-[#444653] bg-slate-100 px-2.5 py-1 rounded-full font-medium">Tùy chọn bổ sung</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {/* Lĩnh vực hoạt động */}
                      <div>
                        <label className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Lĩnh vực hoạt động chuyên ngành
                        </label>
                        <div className="w-full px-3.5 py-2.5 bg-slate-50 border border-dashed border-[#CBD5E1] rounded-xl text-xs text-[#64748B] flex items-center justify-between min-h-[42px]">
                          <span>Cập nhật trong Hồ sơ doanh nghiệp sau khi duyệt</span>
                          <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">Tự động đối soát</span>
                        </div>
                      </div>

                      {/* Website công ty */}
                      <div>
                        <label htmlFor="company-website" className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Website chính thức của công ty
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Globe className="w-4 h-4" />
                          </div>
                          <input
                            id="company-website"
                            type="url"
                            placeholder="https://domain-company.com"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#131B2E] focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all"
                            {...register('website')}
                          />
                        </div>
                        {errors.website && (
                          <p className="text-[11px] text-red-600 mt-1 m-0">{errors.website.message}</p>
                        )}
                      </div>

                      {/* Địa chỉ trụ sở chính (Full span) */}
                      <div className="sm:col-span-2">
                        <label htmlFor="company-address" className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Địa chỉ trụ sở chính / Văn phòng tuyển dụng
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <input
                            id="company-address"
                            type="text"
                            placeholder="Số nhà, tên đường, Phường/Xã, Quận/Huyện, Tỉnh/TP"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#131B2E] focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all"
                            {...register('address')}
                          />
                        </div>
                      </div>

                      {/* Người liên hệ phụ trách */}
                      <div>
                        <label htmlFor="contact-name" className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Họ tên người phụ trách tuyển dụng (HR/Lead)
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <User className="w-4 h-4" />
                          </div>
                          <input
                            id="contact-name"
                            type="text"
                            placeholder="VD: Trần Thị Mai Lan"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#131B2E] focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all"
                            {...register('contact_name')}
                          />
                        </div>
                      </div>

                      {/* Số điện thoại liên hệ */}
                      <div>
                        <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#131B2E] mb-1.5">
                          Số điện thoại liên hệ trực tiếp
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Phone className="w-4 h-4" />
                          </div>
                          <input
                            id="contact-phone"
                            type="tel"
                            placeholder="VD: 0982 123 456"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#131B2E] focus:outline-none focus:ring-2 focus:ring-[#006A63]/20 focus:border-[#006A63] transition-all"
                            {...register('contact_phone')}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ĐIỀU KHOẢN VÀ CAM KẾT */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#444653] space-y-2">
                    <RegistrationConsent checked={watch('terms')} onChange={value => setValue('terms', value, { shouldValidate: true })} />
                    {errors.terms && <p className="text-red-600 m-0">{errors.terms.message}</p>}
                  </div>

                  {/* NÚT BẤM CHÍNH: GỬI HỒ SƠ ĐĂNG KÝ */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-xs text-[#444653] text-center sm:text-left">
                      Đã có tài khoản đã được phê duyệt?{' '}
                      <Link to="/login" className="font-semibold text-[#00288E] hover:underline ml-1">
                        Đăng nhập ngay
                      </Link>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting || !watch('terms')}
                      className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#006A63] hover:bg-[#00544E] disabled:opacity-50 text-white font-medium text-sm transition-all duration-150 shadow-md hover:shadow-lg flex items-center justify-center space-x-2.5 border-0 cursor-pointer"
                    >
                      <span>
                        {onboardingToken
                          ? (isSubmitting ? 'Đang lưu thay đổi…' : 'Lưu & Tiếp tục Bước 2 & 3')
                          : (isSubmitting ? 'Đang gửi hồ sơ…' : 'Gửi hồ sơ đăng ký')}
                      </span>
                      {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </div>
                </form>
              </section>

              {/* CỘT PHẢI (4 COLS ~ 30%): THẺ PREVIEW TRẠNG THÁI PENDING_APPROVAL */}
              <aside className="lg:col-span-4 space-y-6">
                <div className="bg-white rounded-2xl border-2 border-amber-300/80 p-6 shadow-sm relative overflow-hidden">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-semibold text-[#444653] uppercase tracking-wider">Mô phỏng sau khi gửi</span>
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706] border border-amber-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />
                      PENDING_APPROVAL
                    </span>
                  </div>

                  {/* Banner giải thích */}
                  <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-200/90 mb-5">
                    <div className="flex items-start space-x-3">
                      <div className="w-6 h-6 rounded-full bg-amber-200 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-amber-900 leading-snug m-0">
                          Hồ sơ đang chờ Nhà trường phê duyệt
                        </h3>
                        <p className="text-xs text-amber-800 mt-1 mb-0 leading-relaxed">
                          Sau khi gửi đăng ký, tài khoản <strong>chưa thể đăng nhập ngay</strong> cho tới khi Quản trị viên Nhà trường kiểm tra Mã số thuế và phê duyệt hồ sơ. Kết quả sẽ được thông báo qua email.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Tiến trình 3 bước */}
                  <div className="pt-1">
                    <h4 className="text-xs font-bold text-[#131B2E] mb-3.5 flex items-center space-x-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#006A63]" />
                      <span>Tiến trình thẩm định hồ sơ:</span>
                    </h4>

                    <ol className="space-y-3.5 text-xs p-0 m-0 list-none">
                      <li className="flex items-start space-x-3">
                        <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 ring-2 ring-emerald-300">
                          1
                        </div>
                        <div>
                          <span className="font-semibold text-[#131B2E]">Bước 1: Tạo tài khoản doanh nghiệp</span>
                          <p className="text-[#444653] text-[11px] mt-0.5 mb-0">Điền thông tin cơ bản và mã số thuế để khởi tạo tài khoản.</p>
                        </div>
                      </li>

                      <li className="flex items-start space-x-3">
                        <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                          2
                        </div>
                        <div>
                          <span className="font-semibold text-amber-900">Bước 2: Xác minh Email OTP &amp; Hồ sơ GPKD</span>
                          <p className="text-[#444653] text-[11px] mt-0.5 mb-0">Xác thực hộp thư, tải lên GPKD và bằng chứng quyền đại diện.</p>
                        </div>
                      </li>

                      <li className="flex items-start space-x-3">
                        <div className="w-5 h-5 rounded-full bg-blue-100 text-[#00288E] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                          3
                        </div>
                        <div>
                          <span className="font-semibold text-[#00288E]">Bước 3: Chuyển khoản 2.000đ qua payOS</span>
                          <p className="text-[#444653] text-[11px] mt-0.5 mb-0">Chuyển khoản 2.000đ từ tài khoản ngân hàng công ty để đối chiếu pháp nhân.</p>
                        </div>
                      </li>
                    </ol>
                  </div>

                  {/* Thông tin hỗ trợ */}
                  <div className="mt-6 pt-4 border-t border-[#E2E8F0] text-xs text-[#444653] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Thời gian phản hồi:</span>
                      <span className="font-semibold text-[#00288E]">Trong vòng 24 - 48 giờ làm việc</span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-4 mt-8">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#444653]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#131B2E]">Student Connect Portal</span>
            <span>© 2025. Cổng kết nối Đào tạo &amp; Tuyển dụng Đại học 3 Bên.</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => { setPolicyTab('privacy'); setPrivacyOpen(true) }} className="hover:text-[#00288E] transition-colors">
              Chính sách bảo mật
            </button>
            <span className="text-gray-300">•</span>
            <span>Hỗ trợ kỹ thuật: support@edu.vn</span>
          </div>
        </div>
      </footer>
      <RegisterTermsModal open={privacyOpen} tab={policyTab} onTab={setPolicyTab} onClose={() => setPrivacyOpen(false)} onAccept={() => { setValue('terms', true, { shouldValidate: true }); setPrivacyOpen(false) }} />
    </div>
  )
}
