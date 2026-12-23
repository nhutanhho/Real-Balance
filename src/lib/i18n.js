export const LANGUAGES = [
  { id: 'en', label: 'English', shortLabel: 'EN' },
  { id: 'vi', label: 'Tiếng Việt', shortLabel: 'VI' },
];

export const TRANSLATIONS = {
  en: {
    // Tabs
    'tab.overview': 'Overview',
    'tab.assets': 'Assets',
    'tab.history': 'History',
    'tab.settings': 'Settings',

    // Header
    'header.currencyTitle': 'Switch display currency',
    'header.languageTitle': 'Switch language',
    'header.showBalances': 'Show balances',
    'header.hideBalances': 'Hide balances',
    'header.addHolding': 'Add holding',

    // Demo banner
    'demo.banner': 'Viewing sample portfolio data.',
    'demo.startFresh': 'Start fresh',

    // Hero
    'hero.totalNetWorth': 'Total Net Worth',
    'hero.vsDate': 'vs {date}',
    'hero.holdingsTracked': '{count} holding tracked',
    'hero.holdingsTracked_plural': '{count} holdings tracked',
    'hero.addAsset': 'Add asset',
    'hero.snapshot': 'Snapshot',
    'hero.livePrices': 'Live prices',
    'hero.updating': 'Updating…',

    // Categories
    'cat.bank.label': 'Bank',
    'cat.bank.full': 'Bank Accounts',
    'cat.cash.label': 'Cash',
    'cat.cash.full': 'Cash',
    'cat.stocks.label': 'Stocks',
    'cat.stocks.full': 'Stocks & ETFs',
    'cat.crypto.label': 'Crypto',
    'cat.crypto.full': 'Crypto',
    'cat.gold.label': 'Gold',
    'cat.gold.full': 'Gold',

    // Gold units
    'unit.chi': 'chỉ (3.75g)',
    'unit.luong': 'lượng (37.5g)',
    'unit.gram': 'gram',
    'unit.oz': 'troy oz',

    // Overview
    'overview.allocation': 'Allocation',
    'overview.viewAll': 'View all',
    'overview.itemCount': '{count} item',
    'overview.itemCount_plural': '{count} items',
    'overview.trendTitle': 'Net Worth Trend',
    'overview.donutTotal': 'Total',
    'chart.today': 'Today',
    'chart.empty': 'Save a snapshot to start tracking your net worth trend over time.',

    // Assets
    'assets.searchPlaceholder': 'Search bank, stock, crypto, gold…',
    'assets.searchAria': 'Search assets',
    'assets.all': 'All',
    'assets.emptyNone': 'No holdings yet. Add your first bank account, cash wallet, stock, crypto, or gold.',
    'assets.emptyFilter': 'No holdings match your current filter.',
    'assets.addHolding': 'Add Holding',
    'assets.units': 'units',

    // History
    'history.title': 'Net Worth History',
    'history.subtitle': 'Tap Snapshot whenever you update your balances',
    'history.save': 'Save',
    'history.savedTitle': 'Saved Snapshots',
    'history.totalCount': '{count} total',
    'history.empty': 'No snapshots saved yet.',
    'history.manualNote': 'Manual snapshot',
    'history.deleteAria': 'Delete snapshot',
    'history.snapshotNote': '{count} holding',
    'history.snapshotNote_plural': '{count} holdings',

    // Settings
    'settings.preferences': 'Preferences',
    'settings.language': 'Language',
    'settings.languageDesc': 'Switch between English and Vietnamese',
    'settings.displayCurrency': 'Display Currency',
    'settings.displayCurrencyDesc': 'Totals convert using your USD/VND rate',
    'settings.fxRate': 'USD → VND Rate',
    'settings.fxRateDesc': 'Editable anytime or refresh live',
    'settings.fxRateAria': 'USD to VND exchange rate',
    'settings.appearance': 'Appearance',
    'settings.appearanceDesc': 'Light, dark, or match phone',
    'settings.themeAuto': 'Auto',
    'settings.themeLight': 'Light',
    'settings.themeDark': 'Dark',
    'settings.privacyTitle': 'Privacy & Lock',
    'settings.pinTitle': '4-Digit PIN Lock',
    'settings.pinEnabledDesc': 'Enabled — required when reopening app',
    'settings.pinDisabledDesc': 'Optional passcode for checking in public',
    'settings.disable': 'Disable',
    'settings.set': 'Set',
    'settings.pinAria': 'New 4-digit PIN',
    'settings.dataTitle': 'Data & Backup',
    'settings.dataDesc': 'All data stays privately on your device in local storage. Export a JSON backup periodically so you never lose your history.',
    'settings.exportJson': 'Export JSON',
    'settings.importJson': 'Import JSON',
    'settings.loadSample': 'Load Sample',
    'settings.clearAll': 'Clear All',
    'settings.installTitle': 'Install on iPhone',
    'settings.installStep1': 'Open your deployed Real Balance link in Safari.',
    'settings.installStep2': 'Tap the Share icon at the bottom of Safari.',
    'settings.installStep3': 'Scroll down and tap Add to Home Screen.',
    'settings.installStep4': 'Tap Add — it launches full-screen like a native app.',

    // Modal
    'modal.editTitle': 'Edit Holding',
    'modal.addTitle': 'Add Holding',
    'modal.closeAria': 'Close modal',
    'modal.category': 'Category',
    'modal.name': 'Name',
    'modal.placeholder.bank': 'e.g. Vietcombank Checking',
    'modal.placeholder.cash': 'e.g. Wallet Cash',
    'modal.placeholder.stocks': 'e.g. FPT Corporation',
    'modal.placeholder.crypto': 'e.g. Bitcoin',
    'modal.placeholder.gold': 'e.g. 9999 Gold Rings',
    'modal.symbol': 'Ticker / Symbol',
    'modal.inst.cash': 'Location',
    'modal.inst.crypto': 'Wallet / Exchange',
    'modal.inst.gold': 'Brand / Storage',
    'modal.inst.default': 'Bank / Broker',
    'modal.instPlaceholder.cash': 'Wallet, safe…',
    'modal.instPlaceholder.crypto': 'Ledger, Binance…',
    'modal.instPlaceholder.gold': 'SJC, PNJ…',
    'modal.instPlaceholder.default': 'VCB, TCB, SSI…',
    'modal.currentBalance': 'Current Balance',
    'modal.currency': 'Currency',
    'modal.qtyGold': 'Quantity',
    'modal.qtyDefault': 'Amount / Shares',
    'modal.unit': 'Unit',
    'modal.pricePer': 'Price per {unit}',
    'modal.priceCoin': 'coin',
    'modal.priceShare': 'share',
    'modal.note': 'Note (optional)',
    'modal.notePlaceholder': 'Emergency fund, long-term hold…',
    'modal.estimatedValue': 'Estimated Value',
    'modal.delete': 'Delete',
    'modal.deleteAria': 'Delete holding',
    'modal.cancel': 'Cancel',
    'modal.saveChanges': 'Save Changes',
    'modal.errorName': 'Please enter a name for this holding.',
    'modal.errorBalance': 'Please enter a valid balance.',
    'modal.errorQtyPrice': 'Please enter valid quantity and price values.',

    // PIN Lock
    'pin.prompt': 'Enter your 4-digit PIN',
    'pin.error': 'Incorrect PIN. Try again.',
    'pin.backspaceAria': 'Backspace',

    // Toasts
    'toast.updated': 'Holding updated',
    'toast.added': 'Holding added',
    'toast.deleted': 'Holding deleted',
    'toast.snapshotSaved': 'Snapshot saved',
    'toast.snapshotRemoved': 'Snapshot removed',
    'toast.cryptoUpdated': '{count} crypto updated',
    'toast.upToDate': 'Prices are up to date',
    'toast.offline': 'Offline — using saved prices',
    'toast.exported': 'Backup exported',
    'toast.imported': 'Backup imported',
    'toast.invalidBackup': 'Invalid backup file',
    'toast.readError': 'Could not read JSON file',
    'toast.cleared': 'Cleared — ready for your real balances',
    'toast.demoLoaded': 'Sample data loaded',
    'toast.pinDigits': 'Enter exactly 4 digits',
    'toast.pinEnabled': 'PIN lock enabled',
    'toast.pinDisabled': 'PIN lock removed',
  },

  vi: {
    // Tabs
    'tab.overview': 'Tổng quan',
    'tab.assets': 'Tài sản',
    'tab.history': 'Lịch sử',
    'tab.settings': 'Cài đặt',

    // Header
    'header.currencyTitle': 'Đổi tiền tệ hiển thị',
    'header.languageTitle': 'Đổi ngôn ngữ',
    'header.showBalances': 'Hiện số dư',
    'header.hideBalances': 'Ẩn số dư',
    'header.addHolding': 'Thêm tài sản',

    // Demo banner
    'demo.banner': 'Đang xem dữ liệu mẫu.',
    'demo.startFresh': 'Bắt đầu mới',

    // Hero
    'hero.totalNetWorth': 'Tổng tài sản ròng',
    'hero.vsDate': 'so với {date}',
    'hero.holdingsTracked': 'Đang theo dõi {count} khoản',
    'hero.holdingsTracked_plural': 'Đang theo dõi {count} khoản',
    'hero.addAsset': 'Thêm tài sản',
    'hero.snapshot': 'Lưu mốc',
    'hero.livePrices': 'Giá live',
    'hero.updating': 'Đang cập nhật…',

    // Categories
    'cat.bank.label': 'Ngân hàng',
    'cat.bank.full': 'Tài khoản ngân hàng',
    'cat.cash.label': 'Tiền mặt',
    'cat.cash.full': 'Tiền mặt',
    'cat.stocks.label': 'Cổ phiếu',
    'cat.stocks.full': 'Cổ phiếu & ETF',
    'cat.crypto.label': 'Crypto',
    'cat.crypto.full': 'Tiền mã hóa',
    'cat.gold.label': 'Vàng',
    'cat.gold.full': 'Vàng',

    // Gold units
    'unit.chi': 'chỉ (3,75g)',
    'unit.luong': 'lượng (37,5g)',
    'unit.gram': 'gram',
    'unit.oz': 'troy oz',

    // Overview
    'overview.allocation': 'Phân bổ',
    'overview.viewAll': 'Xem tất cả',
    'overview.itemCount': '{count} khoản',
    'overview.itemCount_plural': '{count} khoản',
    'overview.trendTitle': 'Xu hướng tài sản',
    'overview.donutTotal': 'Tổng',
    'chart.today': 'Hôm nay',
    'chart.empty': 'Lưu một mốc để bắt đầu theo dõi xu hướng tài sản theo thời gian.',

    // Assets
    'assets.searchPlaceholder': 'Tìm ngân hàng, cổ phiếu, crypto, vàng…',
    'assets.searchAria': 'Tìm kiếm tài sản',
    'assets.all': 'Tất cả',
    'assets.emptyNone': 'Chưa có tài sản nào. Hãy thêm tài khoản ngân hàng, tiền mặt, cổ phiếu, crypto hoặc vàng đầu tiên.',
    'assets.emptyFilter': 'Không có tài sản nào khớp bộ lọc hiện tại.',
    'assets.addHolding': 'Thêm tài sản',
    'assets.units': 'đơn vị',

    // History
    'history.title': 'Lịch sử tài sản',
    'history.subtitle': 'Nhấn Lưu mốc mỗi khi bạn cập nhật số dư',
    'history.save': 'Lưu',
    'history.savedTitle': 'Các mốc đã lưu',
    'history.totalCount': '{count} mốc',
    'history.empty': 'Chưa có mốc nào được lưu.',
    'history.manualNote': 'Mốc thủ công',
    'history.deleteAria': 'Xóa mốc',
    'history.snapshotNote': '{count} khoản tài sản',
    'history.snapshotNote_plural': '{count} khoản tài sản',

    // Settings
    'settings.preferences': 'Tùy chỉnh',
    'settings.language': 'Ngôn ngữ',
    'settings.languageDesc': 'Chuyển đổi giữa Tiếng Việt và English',
    'settings.displayCurrency': 'Tiền tệ hiển thị',
    'settings.displayCurrencyDesc': 'Quy đổi tổng theo tỷ giá USD/VND của bạn',
    'settings.fxRate': 'Tỷ giá USD → VND',
    'settings.fxRateDesc': 'Chỉnh bất cứ lúc nào hoặc cập nhật live',
    'settings.fxRateAria': 'Tỷ giá USD sang VND',
    'settings.appearance': 'Giao diện',
    'settings.appearanceDesc': 'Sáng, tối hoặc theo hệ thống',
    'settings.themeAuto': 'Tự động',
    'settings.themeLight': 'Sáng',
    'settings.themeDark': 'Tối',
    'settings.privacyTitle': 'Bảo mật & Khóa',
    'settings.pinTitle': 'Khóa PIN 4 số',
    'settings.pinEnabledDesc': 'Đã bật — yêu cầu khi mở lại ứng dụng',
    'settings.pinDisabledDesc': 'Mã khóa tùy chọn khi xem ở nơi công cộng',
    'settings.disable': 'Tắt',
    'settings.set': 'Đặt',
    'settings.pinAria': 'Mã PIN 4 số mới',
    'settings.dataTitle': 'Dữ liệu & Sao lưu',
    'settings.dataDesc': 'Toàn bộ dữ liệu được lưu riêng tư trên thiết bị của bạn. Hãy xuất bản sao lưu JSON định kỳ để không mất lịch sử.',
    'settings.exportJson': 'Xuất JSON',
    'settings.importJson': 'Nhập JSON',
    'settings.loadSample': 'Tải mẫu',
    'settings.clearAll': 'Xóa hết',
    'settings.installTitle': 'Cài đặt trên iPhone',
    'settings.installStep1': 'Mở đường dẫn Real Balance bằng trình duyệt Safari.',
    'settings.installStep2': 'Nhấn biểu tượng Chia sẻ ở thanh dưới Safari.',
    'settings.installStep3': 'Cuộn xuống và chọn Thêm vào Màn hình chính.',
    'settings.installStep4': 'Nhấn Thêm — ứng dụng sẽ mở toàn màn hình như app gốc.',

    // Modal
    'modal.editTitle': 'Chỉnh sửa tài sản',
    'modal.addTitle': 'Thêm tài sản',
    'modal.closeAria': 'Đóng hộp thoại',
    'modal.category': 'Danh mục',
    'modal.name': 'Tên tài sản',
    'modal.placeholder.bank': 'VD: Vietcombank thanh toán',
    'modal.placeholder.cash': 'VD: Tiền trong ví',
    'modal.placeholder.stocks': 'VD: Cổ phiếu FPT',
    'modal.placeholder.crypto': 'VD: Bitcoin',
    'modal.placeholder.gold': 'VD: Nhẫn tròn trơn 9999',
    'modal.symbol': 'Mã / Ký hiệu',
    'modal.inst.cash': 'Nơi cất giữ',
    'modal.inst.crypto': 'Ví / Sàn',
    'modal.inst.gold': 'Thương hiệu / Nơi cất',
    'modal.inst.default': 'Ngân hàng / Công ty CK',
    'modal.instPlaceholder.cash': 'Ví, két sắt…',
    'modal.instPlaceholder.crypto': 'Ledger, Binance…',
    'modal.instPlaceholder.gold': 'SJC, PNJ…',
    'modal.instPlaceholder.default': 'VCB, TCB, SSI…',
    'modal.currentBalance': 'Số dư hiện tại',
    'modal.currency': 'Tiền tệ',
    'modal.qtyGold': 'Số lượng',
    'modal.qtyDefault': 'Số lượng / Cổ phiếu',
    'modal.unit': 'Đơn vị',
    'modal.pricePer': 'Giá mỗi {unit}',
    'modal.priceCoin': 'coin',
    'modal.priceShare': 'cổ phiếu',
    'modal.note': 'Ghi chú (tùy chọn)',
    'modal.notePlaceholder': 'Quỹ khẩn cấp, giữ dài hạn…',
    'modal.estimatedValue': 'Giá trị ước tính',
    'modal.delete': 'Xóa',
    'modal.deleteAria': 'Xóa tài sản',
    'modal.cancel': 'Hủy',
    'modal.saveChanges': 'Lưu thay đổi',
    'modal.errorName': 'Vui lòng nhập tên tài sản.',
    'modal.errorBalance': 'Vui lòng nhập số dư hợp lệ.',
    'modal.errorQtyPrice': 'Vui lòng nhập số lượng và giá hợp lệ.',

    // PIN Lock
    'pin.prompt': 'Nhập mã PIN 4 số của bạn',
    'pin.error': 'Mã PIN không đúng. Vui lòng thử lại.',
    'pin.backspaceAria': 'Xóa ký tự',

    // Toasts
    'toast.updated': 'Đã cập nhật tài sản',
    'toast.added': 'Đã thêm tài sản',
    'toast.deleted': 'Đã xóa tài sản',
    'toast.snapshotSaved': 'Đã lưu mốc tài sản',
    'toast.snapshotRemoved': 'Đã xóa mốc',
    'toast.cryptoUpdated': 'Đã cập nhật {count} crypto',
    'toast.upToDate': 'Giá đã được cập nhật mới nhất',
    'toast.offline': 'Ngoại tuyến — đang dùng giá đã lưu',
    'toast.exported': 'Đã xuất bản sao lưu',
    'toast.imported': 'Đã nhập bản sao lưu',
    'toast.invalidBackup': 'Tệp sao lưu không hợp lệ',
    'toast.readError': 'Không đọc được tệp JSON',
    'toast.cleared': 'Đã xóa — sẵn sàng nhập số dư thật',
    'toast.demoLoaded': 'Đã tải dữ liệu mẫu',
    'toast.pinDigits': 'Vui lòng nhập đúng 4 chữ số',
    'toast.pinEnabled': 'Đã bật khóa PIN',
    'toast.pinDisabled': 'Đã tắt khóa PIN',
  },
};

export function createTranslator(lang = 'en') {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const fallback = TRANSLATIONS.en;

  return function t(key, params = {}) {
    let resolvedKey = key;
    if (
      typeof params.count === 'number' &&
      params.count !== 1 &&
      (dict[`${key}_plural`] || fallback[`${key}_plural`])
    ) {
      resolvedKey = `${key}_plural`;
    }
    let template = dict[resolvedKey] ?? fallback[resolvedKey] ?? key;
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
    return template;
  };
}
