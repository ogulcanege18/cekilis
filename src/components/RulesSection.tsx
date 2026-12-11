export function RulesSection() {
  const rules = [
    {
      num: '01.',
      title: 'Kişiye Özel Kullanıcı Adı ve Şifre',
      body: '12 katılımcının her biri için ayrı kullanıcı adı ve şifre tanımlanmıştır. Giriş yaptığınızda sistem yalnızca sizin hediye alacağınız kişiyi gösterir.',
    },
    {
      num: '02.',
      title: 'Kimse Kendi Adını Çekmez',
      body: 'Eşleştirme tek döngülü rastgele çekiliş algoritması ile oluşturulmuştur. Hiçbir katılımcı kendi adını çekmez ve eşleşmeler kimseyle paylaşılmaz.',
    },
    {
      num: '03.',
      title: 'Hediyeler 15 Aralık Salı Günü Verilecek',
      body: 'Hediyelerinizi 15 Aralık Salı gününe kadar hazırlamanızı rica ederiz. Giriş yaptıktan sonra size hediye alacak kişi için kısa bir tercih notu bırakabilirsiniz.',
    },
  ];

  return (
    <section id="kurallar" className="mx-auto max-w-6xl px-6 py-16">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="font-serif text-3xl font-semibold text-[#1C1917]">
            Çekiliş Kuralları
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            Sürprizin korunması ve herkesin sorunsuz katılabilmesi için üç temel kural uygulanır.
          </p>
        </div>

        <div className="divide-y divide-[#E3DDD2] border-y border-[#E3DDD2] lg:col-span-8">
          {rules.map((rule) => (
            <div key={rule.num} className="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:gap-6">
              <div className="sm:col-span-5">
                <p className="font-serif text-xl font-semibold text-[#1C1917]">
                  <span className="mr-2 font-mono text-sm font-normal text-[#78716C]">
                    {rule.num}
                  </span>
                  {rule.title}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-[#44403C] sm:col-span-7">
                {rule.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
