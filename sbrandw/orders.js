/* يبعت الطلب لـ Supabase قبل ما المتجر يأكده */
(function () {
  const URL_ = "https://pnasikvjvrdktioctiwk.supabase.co", KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuYXNpa3ZqdnJka3Rpb2N0aXdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1NDA1MzAsImV4cCI6MjExNDExNjUzMH0.r7zZzLfmKPJrhI6GOW94gNW923CnzLBh3fVVwnI9-64";
  const STATE = "soBrandAppState_v1";
  let pass = false, busy = false;
  function loadState() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("soBrandBoutiqueDB", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("state");
      r.onsuccess = () => {
        const g = r.result.transaction("state").objectStore("state").get(STATE);
        g.onsuccess = () => res(g.result); g.onerror = () => rej(g.error);
      };
      r.onerror = () => rej(r.error);
    }).catch(() => null).then((s) => s || JSON.parse(localStorage.getItem(STATE) || "{}"));
  }
  document.addEventListener("submit", async (e) => {
    const form = e.target;
    if (form.id !== "checkoutForm") return;
    if (pass) { pass = false; return; }
    e.preventDefault(); e.stopPropagation();
    if (busy) return;
    busy = true;
    try {
      const f = new FormData(form), v = (k) => String(f.get(k) || "").trim();
      const s = await loadState(), cart = s.cart || [], set = s.settings || {};
      const sub = cart.reduce((a, i) => a + i.price * i.qty, 0);
      const gov = v("governorate"), free = Number(set.freeShippingThreshold ?? 2000);
      const ship = free > 0 && sub >= free ? 0 :
        Number(["القاهرة", "الجيزة"].includes(gov) ? set.shippingCairo ?? 55 : set.shippingOther ?? 80);
      let items = cart.map((i) => `• ${i.name} (${i.color} - ${i.size}) × ${i.qty}`).join("\n");
      if (v("notes")) items += "\nملاحظات: " + v("notes");
      const r = await fetch(URL_ + "/rest/v1/orders", {
        method: "POST",
        headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: v("customerName"), phone: v("phone"), address: (gov + " - " + v("address")).slice(0, 300), items: items.slice(0, 2000), total: sub + ship })
      });
      if (!r.ok) throw new Error(r.status);
      pass = true;
      form.requestSubmit();
    } catch (err) {
      alert("الطلب ما اتبعتش. اتأكدي من الاسم ورقم الموبايل (8 أرقام على الأقل) والنت وجربي تاني.");
    } finally { busy = false; }
  }, true);
})();
