/**
 * Sector templates (v17). Each business picks one; it decides which sections the
 * generate page shows (mannequin, patterns), the product categories and the extra
 * instructions sent to the text and image models. Editable in Ayarlar → Sektörler.
 */
export type Sector = {
  id: string;
  name: string;
  use_mannequin: number;
  use_patterns: number;
  categories: string[];
  guide_tr: string;
  guide_en: string;
  builtin: number;
  sort: number;
};

type Seed = Omit<Sector, "builtin" | "sort">;

export const BUILTIN_SECTORS: Seed[] = [
  {
    id: "tekstil",
    name: "Tekstil / Moda",
    use_mannequin: 1,
    use_patterns: 1,
    categories: [],
    guide_tr: "",
    guide_en: "",
  },
  {
    id: "oyuncak",
    name: "Oyuncak",
    use_mannequin: 0,
    use_patterns: 0,
    categories: ["Peluş oyuncak", "Eğitici oyuncak", "Yapboz / kutu oyunu", "Araç / oyuncak araba", "Bebek / figür", "Bebek ürünü", "Yapı / blok seti", "Bahçe / dış mekân oyuncağı"],
    guide_tr:
      "Oyuncak işletmesi. Ürünü renkli, sıcak ve neşeli bir oyun ortamında, çocuk dünyasına uygun bir sahnede göster. Metinlerde oyunun getirdiği eğlenceyi, gelişime katkıyı ve güvenliği vurgula; yaş grubu ürün bilgisinde veya notta varsa mutlaka belirt, yoksa uydurma. Ebeveyne seslen. Sahnede gerçek çocuk yüzü olmasın; gerekirse yalnızca çocuk elleri ya da arkadan görünüm kullan.",
    guide_en:
      "Toy product. Show it in a bright, warm, cheerful play setting suitable for children (playroom, soft rug, pastel tones, natural daylight). Keep the toy exactly as in the reference: same shape, colors, parts and printing. Do not show any realistic child faces; if people are needed, show only small hands or a figure from behind.",
  },
  {
    id: "gida",
    name: "Gıda / Kafe / Restoran",
    use_mannequin: 0,
    use_patterns: 0,
    categories: ["Ana yemek", "Tatlı / pasta", "İçecek", "Kahve", "Kahvaltı", "Paketli gıda", "Menü / kampanya"],
    guide_tr:
      "Gıda / yeme-içme işletmesi. Ürünü iştah açıcı, taze ve gerçekçi göster. Metinlerde lezzet, tazelik ve deneyimi öne çıkar; içerik, fiyat veya kalori bilgisi uydurma, yalnızca verilen bilgileri kullan.",
    guide_en:
      "Food & beverage product. Appetizing, fresh, realistic food photography: soft natural light, shallow depth of field, clean table styling with a few matching props. The food must look exactly like the reference (same portion, ingredients and plating). No steam or garnish that changes the dish.",
  },
  {
    id: "kozmetik",
    name: "Kozmetik / Kişisel bakım",
    use_mannequin: 0,
    use_patterns: 0,
    categories: ["Cilt bakımı", "Makyaj", "Saç bakımı", "Parfüm", "Vücut bakımı", "Set / hediye paketi"],
    guide_tr:
      "Kozmetik / kişisel bakım işletmesi. Temiz, ferah ve premium bir his ver. Metinlerde kullanım hissini ve deneyimi anlat; tıbbi iddia (tedavi eder, iyileştirir vb.) ve kanıtlanmamış sonuç vaadi kullanma.",
    guide_en:
      "Cosmetics product. Clean, airy, premium beauty photography: soft diffused light, minimal props (water drops, stones, petals, fabric), pastel or neutral background. Keep the packaging, label text and colors exactly as in the reference.",
  },
  {
    id: "mobilya",
    name: "Mobilya / Ev dekorasyonu",
    use_mannequin: 0,
    use_patterns: 0,
    categories: ["Oturma grubu", "Masa / sandalye", "Yatak odası", "Aydınlatma", "Dekoratif obje", "Ev tekstili", "Bahçe mobilyası"],
    guide_tr:
      "Mobilya / ev dekorasyonu işletmesi. Ürünü şık ve yaşanmış hissi veren bir iç mekânda göster. Metinlerde konfor, kalite, ölçü ve malzemeyi öne çıkar; ölçü ve malzeme bilgisi verilmemişse uydurma.",
    guide_en:
      "Furniture / home decor product. Place it in a stylish, realistic interior with natural window light and a coherent color scheme; correct scale and perspective. Keep the product's shape, material, color and details exactly as in the reference.",
  },
  {
    id: "elektronik",
    name: "Elektronik / Teknoloji",
    use_mannequin: 0,
    use_patterns: 0,
    categories: ["Telefon / aksesuar", "Bilgisayar", "Ses / kulaklık", "Akıllı ev", "Küçük ev aletleri", "Oyun / konsol"],
    guide_tr:
      "Elektronik / teknoloji işletmesi. Modern ve teknolojik bir his ver. Metinlerde öne çıkan özelliği ve kullanıcıya faydasını net söyle; teknik özellik, garanti veya fiyat bilgisi verilmemişse uydurma.",
    guide_en:
      "Electronics product. Sleek, modern tech advertising look: dark or gradient background, controlled reflections, subtle rim light. Keep the device's design, ports, buttons, logos and colors exactly as in the reference; no extra screens or features.",
  },
  {
    id: "genel",
    name: "Genel (diğer)",
    use_mannequin: 0,
    use_patterns: 0,
    categories: [],
    guide_tr: "",
    guide_en: "",
  },
];

