use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DonationsConfig {
    #[serde(default)] pub btc: String,
    #[serde(default)] pub eth: String,
    #[serde(default)] pub bsc: String,
    #[serde(default)] pub usdt_trc20: String,
    #[serde(default)] pub usdt_erc20: String,
    #[serde(default)] pub sol: String,
    #[serde(default)] pub ton: String,
    #[serde(default)] pub ltc: String,
    #[serde(default)] pub card_rub: String,
    #[serde(default)] pub card_byn: String,
    #[serde(default)] pub boosty_url: String,
    #[serde(default)] pub donationalerts_url: String,
    #[serde(default)] pub card_checkout_url: String,
    #[serde(default)] pub sbp_link: String,
    #[serde(default)] pub sbp_qr_url: String,
}

pub fn load_config(path: &Path) -> DonationsConfig {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn is_b58(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| matches!(b, b'1'..=b'9' | b'A'..=b'H' | b'J'..=b'N' | b'P'..=b'Z' | b'a'..=b'k' | b'm'..=b'z'))
}

fn is_hex40_after_0x(s: &str) -> bool {
    s.len() == 42 && s.starts_with("0x") && s[2..].bytes().all(|b| b.is_ascii_hexdigit())
}

pub fn is_valid_card(s: &str) -> bool {
    let d = s.trim();
    if !(13..=19).contains(&d.len()) || !d.bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    if d.bytes().all(|b| b == d.as_bytes()[0]) {
        return false;
    }
    let digits: Vec<u32> = d.bytes().map(|b| (b - b'0') as u32).collect();
    let mut sum = 0u32;
    for (i, &v) in digits.iter().rev().enumerate() {
        if i % 2 == 1 {
            let doubled = v * 2;
            sum += if doubled >= 10 { doubled - 9 } else { doubled };
        } else {
            sum += v;
        }
    }
    sum % 10 == 0
}

fn format_card(d: &str) -> String {
    let mut out = String::with_capacity(d.len() + d.len() / 4);
    for (i, ch) in d.chars().enumerate() {
        if i > 0 && i % 4 == 0 {
            out.push(' ');
        }
        out.push(ch);
    }
    out
}

fn mask_card(d: &str) -> String {
    format!("{} •••• •••• {}", &d[..4], &d[d.len() - 4..])
}

pub fn is_valid_wallet(key: &str, addr: &str) -> bool {
    let a = addr.trim();
    if a.is_empty() || a.contains(char::is_whitespace) {
        return false;
    }
    if a.contains("...") || a.to_lowercase().contains("your") || a.to_lowercase().contains("example") || a.to_lowercase().contains("placeholder") {
        return false;
    }
    match key {
        "btc" => {
            let low = a.to_lowercase();
            if low.starts_with("bc1") {
                a.len() >= 39 && a.len() <= 62 && a.bytes().all(|b| b.is_ascii_alphanumeric())
            } else if a.starts_with('1') || a.starts_with('3') {
                (26..=35).contains(&a.len()) && is_b58(a)
            } else {
                false
            }
        }
        "eth" | "usdt_erc20" | "bsc" => is_hex40_after_0x(a),
        "usdt_trc20" => a.starts_with('T') && a.len() == 34 && is_b58(a),
        "sol" => (32..=44).contains(&a.len()) && is_b58(a),
        "ton" => {
            if (a.starts_with("UQ") || a.starts_with("EQ")) && a.len() == 48 {
                a.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
            } else if a.len() == 66 && a.starts_with("0:") {
                a[2..].bytes().all(|b| b.is_ascii_hexdigit())
            } else {
                false
            }
        }
        "ltc" => {
            if a.to_lowercase().starts_with("ltc1") {
                (39..=62).contains(&a.len()) && a.bytes().all(|b| b.is_ascii_alphanumeric())
            } else if a.starts_with('L') || a.starts_with('M') {
                (26..=35).contains(&a.len()) && is_b58(a)
            } else {
                false
            }
        }
        _ => false,
    }
}

fn valid_https_url(s: &str) -> Option<String> {
    let t = s.trim();
    if t.is_empty() || !t.starts_with("https://") || t.len() < 10 || t.chars().any(char::is_whitespace) || t.contains('<') || t.contains('"') {
        return None;
    }
    Some(t.to_string())
}

fn valid_qr_image(s: &str) -> Option<String> {
    let t = s.trim();
    if let Some(u) = valid_https_url(t) {
        return Some(u);
    }
    if t.starts_with('/') && !t.starts_with("//") && !t.contains("..") && !t.contains('<') && !t.chars().any(char::is_whitespace) {
        return Some(t.to_string());
    }
    None
}

#[derive(Debug, Clone, Serialize)]
pub struct WalletOut {
    pub key: String,
    pub symbol: String,
    pub name: String,
    pub network: String,
    pub warning: String,
    pub color: String,
    pub qr_payload: String,
    pub qr_image: Option<String>,
    pub address: Option<String>,
    pub configured: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct CardOut {
    pub key: String,
    pub title: String,
    pub subtitle: String,
    pub tag: String,
    pub masked: String,
    pub formatted: String,
    pub number: Option<String>,
    pub configured: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct PaymentLinksOut {
    pub boosty_url: Option<String>,
    pub donationalerts_url: Option<String>,
    pub card_checkout_url: Option<String>,
    pub sbp_link: Option<String>,
    pub sbp_qr_url: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SupportOut {
    pub wallets: Vec<WalletOut>,
    pub cards: Vec<CardOut>,
    pub links: PaymentLinksOut,
    pub any_wallet_configured: bool,
    pub any_card_configured: bool,
    pub any_link_configured: bool,
}

pub fn build_support(cfg: &DonationsConfig) -> SupportOut {
    struct Meta<'a> { key: &'a str, symbol: &'a str, name: &'a str, network: &'a str, warning: &'a str, color: &'a str, addr: &'a str, scheme: &'a str, qr: &'a str }
    let specs = [
        Meta { key: "btc", symbol: "BTC", name: "Bitcoin", network: "Bitcoin · on-chain", warning: "Только основная сеть Bitcoin (SegWit / on-chain). Не отправлять WBTC или BTC в сети BNB Smart Chain.", color: "#f7931a", addr: &cfg.btc, scheme: "bitcoin:", qr: "/support/qr-btc.png" },
        Meta { key: "usdt_trc20", symbol: "TRX", name: "Сеть TRON (TRX и токены TRC-20)", network: "TRON · TRC-20", warning: "Только сеть TRON (TRC-20): принимаются TRX и токены сети TRON, включая USDT TRC-20. Не отправлять в сетях Ethereum (ERC-20) или BNB Chain (BEP-20).", color: "#eb0029", addr: &cfg.usdt_trc20, scheme: "", qr: "/support/qr-tron.png" },
        Meta { key: "eth", symbol: "ETH", name: "Ethereum", network: "Ethereum · Mainnet (ERC-20)", warning: "Только сеть Ethereum Mainnet (ERC-20): ETH и токены ERC-20. Для перевода в сети BNB Smart Chain используйте вкладку BSC.", color: "#8c9eff", addr: &cfg.eth, scheme: "", qr: "/support/qr-eth.png" },
        Meta { key: "bsc", symbol: "BSC", name: "BNB Smart Chain (BEP-20)", network: "BNB Smart Chain · BEP-20", warning: "Только сеть BNB Smart Chain (BEP-20): BNB и токены BEP-20. Не отправлять через Ethereum Mainnet (ERC-20) — средства будут потеряны.", color: "#f0b90b", addr: &cfg.bsc, scheme: "", qr: "/support/qr-bsc.png" },
        Meta { key: "sol", symbol: "SOL", name: "Solana", network: "Solana · SPL", warning: "Только сеть Solana: SOL и токены в сети Solana.", color: "#a882ff", addr: &cfg.sol, scheme: "", qr: "/support/qr-sol.png" },
        Meta { key: "usdt_erc20", symbol: "USDT", name: "Tether USD (ERC-20)", network: "Ethereum · ERC-20", warning: "Только сеть Ethereum (ERC-20). Учтите комиссию сети — она заметно выше, чем в TRC-20.", color: "#26a17b", addr: &cfg.usdt_erc20, scheme: "", qr: "" },
        Meta { key: "ton", symbol: "TON", name: "Toncoin", network: "TON", warning: "Только нативный TON в сети TON (не токены-обёртки в BSC/ETH).", color: "#0098ea", addr: &cfg.ton, scheme: "", qr: "" },
        Meta { key: "ltc", symbol: "LTC", name: "Litecoin", network: "Litecoin", warning: "Только основная сеть Litecoin (LTC).", color: "#6b93d6", addr: &cfg.ltc, scheme: "", qr: "" },
    ];
    let wallets: Vec<WalletOut> = specs.into_iter().map(|m| {
        let clean = m.addr.trim();
        let ok = is_valid_wallet(m.key, clean);
        let addr_opt = if ok { Some(clean.to_string()) } else { None };
        let qr = if ok { format!("{}{}", m.scheme, clean) } else { String::new() };
        WalletOut {
            key: m.key.into(),
            symbol: m.symbol.into(),
            name: m.name.into(),
            network: m.network.into(),
            warning: m.warning.into(),
            color: m.color.into(),
            qr_payload: qr,
            qr_image: if ok && !m.qr.is_empty() { Some(m.qr.to_string()) } else { None },
            address: addr_opt,
            configured: ok,
        }
    }).collect();

    let card_specs = [
        ("card_rub", "Перевод в рублях (RUB)", "Банковская карта для переводов в российских рублях", "RUB", &cfg.card_rub),
        ("card_byn", "Перевод в BYN, USD или EUR", "Карта для переводов в белорусских рублях, долларах США и евро", "BYN · USD · EUR", &cfg.card_byn),
    ];
    let cards: Vec<CardOut> = card_specs.into_iter().map(|(key, title, sub, tag, raw)| {
        let clean = raw.trim();
        let ok = is_valid_card(clean);
        CardOut {
            key: key.into(),
            title: title.into(),
            subtitle: sub.into(),
            tag: tag.into(),
            masked: if ok { mask_card(clean) } else { String::new() },
            formatted: if ok { format_card(clean) } else { String::new() },
            number: if ok { Some(clean.to_string()) } else { None },
            configured: ok,
        }
    }).collect();

    let links = PaymentLinksOut {
        boosty_url: valid_https_url(&cfg.boosty_url),
        donationalerts_url: valid_https_url(&cfg.donationalerts_url),
        card_checkout_url: valid_https_url(&cfg.card_checkout_url),
        sbp_link: valid_https_url(&cfg.sbp_link),
        sbp_qr_url: valid_qr_image(&cfg.sbp_qr_url),
    };
    let any_wallet_configured = wallets.iter().any(|w| w.configured);
    let any_card_configured = cards.iter().any(|c| c.configured);
    let any_link_configured = links.boosty_url.is_some() || links.donationalerts_url.is_some()
        || links.card_checkout_url.is_some() || links.sbp_link.is_some() || links.sbp_qr_url.is_some();

    SupportOut { wallets, cards, links, any_wallet_configured, any_card_configured, any_link_configured }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wallet_validators_accept_real_shapes_and_reject_wrong_networks() {
        assert!(is_valid_wallet("btc", "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4"));
        assert!(is_valid_wallet("btc", "1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH"));
        assert!(is_valid_wallet("eth", "0x000000000000000000000000000000000000dEaD"));
        assert!(is_valid_wallet("usdt_erc20", "0xdAC17F958D2ee523a2206206994597C13D831ec7"));
        assert!(is_valid_wallet("bsc", "0x96be20277b2DA2Ad0BE8788b9409B11A95a9f5BB"));
        assert!(!is_valid_wallet("usdt_trc20", "0xdAC17F958D2ee523a2206206994597C13D831ec7"));
        let exact_34 = format!("T{}", "a".repeat(33));
        assert_eq!(exact_34.len(), 34);
        assert!(is_valid_wallet("usdt_trc20", &exact_34));
        assert!(!is_valid_wallet("usdt_trc20", "TXYZ"));
    }

    #[test]
    fn card_luhn_and_masking_work() {
        assert!(is_valid_card("4916989720544278"));
        assert!(is_valid_card("4916989671239373"));
        assert!(!is_valid_card("4916989720544279"));
        assert!(!is_valid_card("0000000000000000"));
        assert!(!is_valid_card("1234 5678"));
        assert_eq!(mask_card("4916989720544278"), "4916 •••• •••• 4278");
        assert_eq!(format_card("4916989720544278"), "4916 9897 2054 4278");

        let mut cfg = DonationsConfig::default();
        cfg.card_rub = "4916989720544278".into();
        cfg.card_byn = "4916989720544279".into();
        let out = build_support(&cfg);
        let rub = out.cards.iter().find(|c| c.key == "card_rub").unwrap();
        assert!(rub.configured && rub.masked == "4916 •••• •••• 4278");
        let byn = out.cards.iter().find(|c| c.key == "card_byn").unwrap();
        assert!(!byn.configured);
        assert!(out.any_card_configured);
    }

    #[test]
    fn build_support_hides_invalid_or_empty_and_rejects_bad_urls() {
        let mut cfg = DonationsConfig::default();
        cfg.btc = "YOUR_BTC_ADDRESS".into();
        cfg.eth = "0xdeadbeef".into();
        let valid_trc = format!("T{}", "a".repeat(33));
        cfg.usdt_trc20 = valid_trc.clone();
        cfg.boosty_url = "javascript:alert(1)".into();
        cfg.donationalerts_url = "https://www.donationalerts.com/r/test".into();
        let out = build_support(&cfg);
        assert!(!out.wallets.iter().find(|w| w.key == "btc").unwrap().configured);
        assert!(!out.wallets.iter().find(|w| w.key == "eth").unwrap().configured);
        let t = out.wallets.iter().find(|w| w.key == "usdt_trc20").unwrap();
        assert!(t.configured && t.address.as_deref() == Some(valid_trc.as_str()));
        assert_eq!(t.qr_image.as_deref(), Some("/support/qr-tron.png"));
        assert!(out.links.boosty_url.is_none());
        assert_eq!(out.links.donationalerts_url.as_deref(), Some("https://www.donationalerts.com/r/test"));
        assert!(out.any_link_configured);
        assert!(!out.any_card_configured);
    }
}
