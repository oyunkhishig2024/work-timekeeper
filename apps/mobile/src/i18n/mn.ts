/** Every text the employee sees (Mongolian). Error texts are keyed by the API's stable `code`. */
export const mn = {
  appName: "Timekeeper Work",
  crash: {
    title: "Алдаа гарлаа",
    body: "Уучлаарай, апп алдаа гаргалаа. Дахин оролдоно уу.",
  },
  common: {
    continue: "Үргэлжлүүлэх",
    cancel: "Болих",
    retry: "Дахин оролдох",
    loading: "Ачаалж байна…",
    back: "Буцах",
    refresh: "Шинэчлэх",
    showPassword: "Харуулах",
    hidePassword: "Нуух",
  },
  login: {
    title: "Нэвтрэх",
    orgCode: "Байгууллагын код",
    username: "Нэвтрэх нэр",
    password: "Нууц үг",
    submit: "Нэвтрэх",
    code: "6 оронтой код",
    codeHelp: "Authenticator аппын код, эсвэл сэргээх код.",
    codeTitle: "Хоёр шатлалт баталгаажуулалт",
    newPasswordTitle: "Шинэ нууц үг",
    newPasswordHelp: "Нууц үгээ солих шаардлагатай. 10-аас дээш тэмдэгттэй байна.",
    currentPassword: "Одоогийн нууц үг",
    newPassword: "Шинэ нууц үг",
    setupTotp:
      "Хоёр шатлалт нэвтрэлтийг эхлээд вэб аппаар тохируулна уу, дараа нь энд нэвтэрнэ үү.",
    signOut: "Гарах",
    signOutTitle: "Гарах уу?",
    signOutText:
      "Гарвал ирц автоматаар бүртгэгдэхээ болино. Дахин нэвтэрч орох хүртэл утас ирц бүртгэхгүй.",
  },
  register: {
    title: "Утсаа бүртгүүлэх",
    help: "Хүний нөөцөөс авсан QR кодыг уншуулна уу. Зөвшөөрлийн хуудсанд гарын үсэг зурсан байх шаардлагатай.",
    scan: "QR уншуулах",
    scanning: "QR кодыг камерын өмнө барина уу",
    notOurQr: "Энэ QR код Timekeeper Work-ийнх биш байна.",
    cameraDenied: "QR уншихад камерын зөвшөөрөл хэрэгтэй.",
    done: "Утас бүртгэгдлээ",
  },
  diag: {
    title: "Сүүлийн үйлдлүүд",
    help: "Апп юу хийснийг энд харуулна. Асуудал гарвал энэ жагсаалтыг хүнд үзүүлнэ үү.",
    empty: "Одоогоор бүртгэл алга.",
  },
  health: {
    title: "Утасны шалгалт",
    help: "Ирц найдвартай бүртгэгдэхэд дараах зүйл шаардлагатай.",
    locationAlways: "Байршил: үргэлж зөвшөөрөх",
    locationAlwaysHint: "Арын горимд ажиллахад шаардлагатай",
    locationPrecise: "Нарийвчлалтай байршил",
    locationPreciseHint: "Ойролцоо биш, яг байршлыг ашиглана",
    locationServices: "Байршлын үйлчилгээ асаалттай",
    locationServicesHint: "Утасны тохиргооноос GPS-ийг асаана",
    battery: "Батарейны хязгаарлалт унтраах",
    batteryHint:
      "Тохиргоо → Апп → Timekeeper Work → Батарей → Хязгаарлалтгүй. Апп унтрахаас сэргийлнэ",
    autostart: "Автомат эхлэх (Autostart) асаах",
    autostartHint:
      "Xiaomi/Redmi утсанд: Тохиргоо → Апп → Зөвшөөрөл → Autostart → Timekeeper Work-ийг асаана. Үгүй бол апп бүртгэх үед гацна",
    grant: "Зөвшөөрөх",
    confirm: "Хийсэн",
    openSettings: "Тохиргоо нээх",
    allGood: "Бүх шалгалт ногоон",
  },
  today: {
    title: "Өнөөдөр",
    expectedAt: "Ажлын цаг",
    place: "Байршил",
    notExpected: "Өнөөдөр ажиллах өдөр биш",
    pending: "Хүлээгдэж байна",
    pendingHint: "Ажлын байрны орчимд орвол автоматаар бүртгэнэ.",
    onTime: "Цагтаа ирсэн",
    late: "Хоцорсон",
    excused: "Шалтгаантай",
    noShow: "Ирээгүй",
    workedOffDay: "Амралтын өдөр ажилласан",
    arrived: "Ирсэн",
    left: "Гарсан",
    inside: "Байгаа",
    unknown: "Тодорхойгүй",
    waiting: (n: number) => `Илгээгдээгүй ${n} бүртгэл`,
    synced: "Бүх бүртгэл илгээгдсэн",
    syncNow: "Одоо илгээх",
    offline: "Сүлжээ алга: бүртгэл хадгалагдсан, холбогдмогц илгээнэ",
    blocked: "Энэ утасны бүртгэл зөвшөөрөгдөхгүй байна. Хүний нөөцтэй холбогдоно уу.",
    signedOut: "Дахин нэвтэрнэ үү",
    watching: (n: number) => `${n} байршил хянаж байна`,
    notWatching: "Байршил хянахгүй байна",
  },
  history: {
    title: "Миний ирц",
    onTime: "Цагтаа",
    late: "Хоцорсон",
    noShow: "Ирээгүй",
    short: "Дутуу",
    over: "Илүү",
    earlyLeave: "Эрт гарсан",
    overtime: "Илүү цаг",
    empty: "Энэ сард бүртгэл алга",
    monthTitle: (key: string) => `${key.slice(0, 4)} оны ${Number(key.slice(5))}-р сар`,
  },
  unlinked: {
    NOT_LINKED: {
      title: "Ажилтны бүртгэлтэй холбогдоогүй байна",
      body: "Таны эрх ажилтны бүртгэлтэй холбогдоогүй тул утсаар ирц бүртгэх боломжгүй. Хүний нөөцөд хандана уу.",
    },
    WEB_ONLY: {
      title: "Энэ эрх утсаар ирц бүртгэдэггүй",
      body: "Таны эрх зөвхөн вэб удирдлагын хэсэгт ажилладаг бөгөөд утсаар ирц бүртгэгдэхгүй. Вэб хуудсаар нэвтэрнэ үү.",
    },
  },
  tabs: { today: "Өнөөдөр", history: "Түүх", device: "Утас" },
  errors: {
    network: "Сүлжээнд холбогдож чадсангүй. Дахин оролдоно уу.",
    unknown: "Алдаа гарлаа. Дахин оролдоно уу.",
    INVALID_CREDENTIALS: "Байгууллагын код, нэвтрэх нэр эсвэл нууц үг буруу байна.",
    ACCOUNT_LOCKED: "Нэвтрэх эрх түр хаагдсан. 15 минутын дараа оролдоно уу.",
    TOO_MANY_REQUESTS: "Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.",
    RATE_LIMITED: "Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.",
    IP_TEMPORARILY_BLOCKED: "Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.",
    DEVICE_RATE_LIMITED: "Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.",
    INVALID_CODE: "Код буруу байна.",
    CONSENT_REQUIRED:
      "Зөвшөөрлийн хуудсанд гарын үсэг зурсан бүртгэл олдсонгүй. Хүний нөөцөд хандана уу.",
    QR_INVALID: "QR код буруу байна.",
    QR_CANCELLED: "QR код цуцлагдсан байна.",
    QR_EXPIRED: "QR кодын хугацаа дууссан.",
    QR_USED_UP: "QR кодыг ашиглах хязгаар дууссан.",
    QR_NOT_FOR_YOU: "Энэ QR код өөр ажилтных.",
    QR_ALREADY_USED: "Энэ QR кодыг ашигласан байна.",
    DEVICE_ALREADY_REGISTERED:
      "Таны утас бүртгэлтэй байна. Солих бол Хүний нөөцөөс шинэчлэх QR авна уу.",
    REPLACEMENT_QR_REQUIRED: "Утас солихын тулд Хүний нөөцөөс шинэчлэх QR авна уу.",
    DEVICE_CONFLICT: "Энэ утас өөр хүнд бүртгэлтэй байна.",
    EMPLOYEE_ONLY: "Энэ эрх ажилтны бүртгэлтэй холбогдоогүй байна. Хүний нөөцөд хандана уу.",
    ATTESTATION_UNAVAILABLE: "Утасны баталгаажуулалт түр боломжгүй. Дараа оролдоно уу.",
  } as Record<string, string> & { network: string; unknown: string },
};

/** The text for an error that comes with a wait: «…45 секундийн дараа дахин оролдоно уу». */
export function waitText(code: string | undefined, whenText: string): string {
  return code === "ACCOUNT_LOCKED"
    ? `Нэвтрэх эрх түр хаагдсан. ${whenText} дараа дахин оролдоно уу.`
    : `Хэт олон оролдлого. ${whenText} дараа дахин оролдоно уу.`;
}

/** The text for an error code, or a general one. */
export function errorText(code: string | undefined): string {
  return (code && mn.errors[code]) || mn.errors.unknown;
}
