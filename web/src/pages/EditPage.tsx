import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CATEGORIES, type Category, type Nutrients, type ProductInput } from '@sach/shared';
import { api, ApiError, type LabelDraft } from '../api.ts';
import { ProductReport } from '../components/ProductReport.tsx';
import { Status } from '../components/bits.tsx';

type Form = Omit<ProductInput, 'n' | 'serving'> & { n: Record<keyof Nutrients, string>; serving: string };

const NUTRIENTS: [keyof Nutrients, string][] = [
  ['kcal', 'Energy, kcal'],
  ['sugar', 'Total sugars, g'],
  ['sat', 'Saturated fat, g'],
  ['trans', 'Trans fat, g'],
  ['na', 'Sodium, mg'],
  ['fibre', 'Dietary fibre, g'],
  ['protein', 'Protein, g'],
];
const MISSING_LABEL: Record<string, string> = { kcal: 'energy', sugar: 'sugar', sat: 'saturated fat', trans: 'trans fat', sodiumMg: 'sodium', fibre: 'fibre', protein: 'protein' };

const empty: Form = {
  name: '', brand: '', barcode: '', category: 'biscuit', drink: false, ingredients: '', claims: '', serving: '',
  n: { kcal: '', sugar: '', sat: '', trans: '', na: '', fibre: '', protein: '' },
};

const toForm = (p: ProductInput): Form => ({
  ...p,
  brand: p.brand ?? '',
  barcode: p.barcode ?? '',
  serving: p.serving == null ? '' : String(p.serving),
  n: Object.fromEntries(NUTRIENTS.map(([k]) => [k, String(p.n[k] ?? '')])) as Form['n'],
});

const num = (s: string) => {
  const v = parseFloat(String(s).replace(',', '.'));
  return Number.isFinite(v) && v >= 0 ? v : 0;
};
const toInput = (f: Form): ProductInput => ({
  ...f,
  name: f.name.trim(),
  brand: f.brand?.trim() || null,
  barcode: f.barcode?.replace(/\D/g, '') || null,
  serving: f.serving ? num(f.serving) : null,
  n: Object.fromEntries(NUTRIENTS.map(([k]) => [k, num(f.n[k])])) as unknown as Nutrients,
});

export function EditPage() {
  const id = useParams().id ? Number(useParams().id) : null;
  const nav = useNavigate();
  const { state } = useLocation() as { state?: { draft?: LabelDraft } };
  const [params] = useSearchParams();
  const draft = state?.draft;
  const [form, setForm] = useState<Form>(() =>
    draft ? { ...toForm(draft.product), barcode: params.get('barcode') ?? '' } : { ...empty, barcode: params.get('barcode') ?? '' },
  );
  const [msg, setMsg] = useState<{ text: string; error?: boolean; busy?: boolean } | null>(
    draft
      ? {
          text:
            draft.missing.length || draft.unreadable
              ? `Read from your photo. Could not see: ${draft.unreadable || draft.missing.map((m) => MISSING_LABEL[m] ?? m).join(', ')}. Fill those in for a fair score.`
              : 'Read from your photo. Check the numbers match the pack, then save.',
        }
      : null,
  );
  const [loaded, setLoaded] = useState(!id);

  useEffect(() => {
    if (!id) return;
    api.get(id).then(
      (p) => (setForm(toForm(p)), setLoaded(true)),
      (e: ApiError) => setMsg({ text: e.message, error: true }),
    );
  }, [id]);

  const preview = useMemo(() => toInput(form), [form]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setN = (k: keyof Nutrients, v: string) => setForm((f) => ({ ...f, n: { ...f.n, [k]: v } }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setMsg({ text: 'Saving…', busy: true });
    try {
      const saved = id ? await api.update(id, preview) : await api.create(preview, draft ? 'label' : undefined);
      nav(`/product/${saved.id}`);
    } catch (err) {
      const ae = err as ApiError;
      if (ae.status === 409 && typeof ae.body.id === 'number')
        return setMsg({ text: 'A product with this barcode is already in Sach. Opening it…' }), setTimeout(() => nav(`/product/${ae.body.id}`), 900);
      setMsg({ text: ae.message, error: true });
    }
  };

  if (!loaded) return <div className="band wrap"><Status {...(msg ?? { text: 'Loading…', busy: true })} /></div>;

  return (
    <div className="band grid wrap">
      <form className="form" onSubmit={save}>
        <h1 className="h1s w">{id ? 'Edit product' : 'Add a product'}</h1>
        <p className="note w">Copy the numbers from the pack: per 100 g, or per 100 ml for drinks. If the label gives salt, sodium mg = salt g × 400.</p>
        <label className="w">Product name<input id="f-name" required value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label>Brand<input id="f-brand" value={form.brand ?? ''} onChange={(e) => set('brand', e.target.value)} /></label>
        <label>Barcode<input id="f-barcode" inputMode="numeric" value={form.barcode ?? ''} onChange={(e) => set('barcode', e.target.value)} /></label>
        <label>Aisle
          <select id="f-cat" value={form.category} onChange={(e) => set('category', e.target.value as Category)}>
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="ck"><input id="f-drink" type="checkbox" checked={form.drink} onChange={(e) => set('drink', e.target.checked)} /> Liquid, per 100 ml</label>
        {NUTRIENTS.map(([k, label]) => (
          <label key={k}>{label}<input id={`f-${k}`} inputMode="decimal" value={form.n[k]} onChange={(e) => setN(k, e.target.value)} /></label>
        ))}
        <label>Serving size, g or ml<input id="f-serving" inputMode="decimal" value={form.serving} onChange={(e) => set('serving', e.target.value)} /></label>
        <label className="w">Ingredients, as printed<textarea id="f-ing" value={form.ingredients} onChange={(e) => set('ingredients', e.target.value)} /></label>
        <label className="w">Front-of-pack claims<input id="f-claims" placeholder="multigrain, high protein, no added sugar…" value={form.claims} onChange={(e) => set('claims', e.target.value)} /></label>
        <div className="w"><Status {...(msg ?? {})} /></div>
        <div className="row w">
          <button className="primary">{id ? 'Save changes' : 'Save to Sach'}</button>
          <button type="button" onClick={() => nav(-1)}>Cancel</button>
        </div>
      </form>
      <div className="card sticky">
        <p className="note">Live preview: the score updates as you type.</p>
        <ProductReport product={{ ...preview, name: preview.name || 'Untitled product' }} />
      </div>
    </div>
  );
}
