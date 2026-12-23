# StreamHub — متجر اشتراكات رقمية (نسخة تجريبية)

Demo storefront + owner dashboard for a digital-subscriptions business (Netflix, IPTV, AI tools,
software, gaming, phone services, tool rentals). Arabic first, with an Arabic / French switch.

Everything is a static site: **no build step, no server, no dependencies**.
Orders, services and users live in the browser's `localStorage`.

---

## الملفات / Files

| File | What it is |
| --- | --- |
| `index.html` | المتجر — storefront with category tabs and the order form |
| `dashboard.html` | لوحة التحكم — login, orders, customers, services & prices, users |
| `styles.css` | كل التصميم (dark neon) |
| `data.js` | الأقسام، الخدمات الافتراضية، وكل نصوص الموقع (عربي/فرنسي) |
| `app.js` | التخزين، اللغة، وواجهة المتجر |
| `dash.js` | لوحة التحكم: الصلاحيات، الطلبات، الخدمات، المستخدمين |
| `manifest.webmanifest` + `icon-*.png` | أيقونات وبيانات التطبيق (تفيد تحويله لـ APK بعدين) |

## التشغيل / Run

Static files — open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

## حسابات الدخول التجريبية / Demo logins

| Role | Username | Password | Can do |
| --- | --- | --- | --- |
| أدمن / Admin | `admin` | `admin123` | كل حاجة: الطلبات، العملاء، إضافة/تعديل/حذف الخدمات والأسعار، المستخدمين |
| موظف / Employee | `employee` | `employee123` | يشوف الطلبات ويغيّر حالتها ويسجّل بيانات الحساب — بدون تعديل خدمات أو مستخدمين |

> الدخول تجريبي في المتصفح فقط (كلمات السر مخزّنة في `localStorage`). النسخة الحقيقية لازم يكون
> فيها سيرفر وقاعدة بيانات وكلمات سر مشفّرة.

## تعديل الخدمات والأسعار

كل حاجة بتتعدل من **لوحة التحكم ← الخدمات**: إضافة خدمة، تعديل الاسم (عربي/فرنسي)، القسم،
الأيقونة واللون، والمدد والأسعار. التغيير يظهر في المتجر على طول. مفيش أي سعر أو خدمة hard-coded
في الواجهة — `data.js` فيه القيم الافتراضية بس، وأول تحميل بينسخها لـ localStorage.

## الطلبات

- المتجر: العميل يختار الخدمة والمدة، يكتب اسمه ورقمه، الطلب يتسجل.
- لوحة التحكم: الطلب يظهر بحالة **جديد**، وتغيّرها لـ مدفوع / مفعّل / مكتمل، وتسجّل بيانات الحساب
  اللي بعتّها للعميل في نفس الطلب.
- في 3 طلبات تجريبية معروضة أول مرة — زر «مسح الطلبات التجريبية» بيشيلها.

## التحويل لـ APK

الموقع static بالكامل وبيشتغل من `file://` أو أي hosting، وده بيخلي تغليفه سهل:
Capacitor / Cordova / WebView wrapper — تحط الملفات في `www/` وتبني الـ APK.
مفيش أي API خارجي غير خطوط Google (تقدر تشيلها وتستخدم خط النظام لو عايز الموقع يشتغل أوفلاين).

## ملاحظات

- رقم واتساب المتجر في سطر واحد في `app.js`: `WHATSAPP`.
- العملة في `app.js`: `CURRENCY` (دج / DA).
- الأسعار كلها نماذج للعرض — مفيش أي ادعاء بأسعار أو خدمات حقيقية.
