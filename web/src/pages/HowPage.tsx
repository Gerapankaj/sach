import { THRESHOLDS } from '@sach/shared';

export function HowPage() {
  return (
    <div className="band wrap how">
      <h1 className="h1s">How the score works</h1>
      <div className="cols3">
        <div>
          <div className="big">60</div>
          <p><b>Nutrition.</b> Points against energy, sugar, saturated and trans fat and salt; points for fibre and protein. Adapted from the Nutri-Score algorithm used on packs across Europe.</p>
          <div className="big">30</div>
          <p><b>Additives.</b> Each INS number is rated by current evidence. A moderate-risk additive costs 8, a low-risk one 3. A high-risk additive costs 15 and caps the whole score at 49.</p>
          <div className="big">10</div>
          <p><b>Ingredients.</b> Loses points when maida or sugar comes first, for palm oil, for hydrogenated fat or vanaspati, and when sugar hides under three or more names.</p>
        </div>
        <div>
          <h3>Red warning labels</h3>
          <p>FSSAI has not notified the final front-of-pack format yet, so Sach uses the UK “high” cut-offs per 100 g or 100 ml.</p>
          <div className="scroll">
            <table>
              <thead><tr><th>Nutrient</th><th>Food</th><th>Drink</th></tr></thead>
              <tbody>
                <tr><td>Sugar</td><td>over {THRESHOLDS.food.sugar} g</td><td>over {THRESHOLDS.drink.sugar} g</td></tr>
                <tr><td>Saturated fat</td><td>over {THRESHOLDS.food.sat} g</td><td>over {THRESHOLDS.drink.sat} g</td></tr>
                <tr><td>Sodium</td><td>over {THRESHOLDS.food.na} mg</td><td>over {THRESHOLDS.drink.na} mg</td></tr>
                <tr><td>Trans fat</td><td colSpan={2}>any hydrogenated fat, or over 0.2 g</td></tr>
              </tbody>
            </table>
          </div>
          <p>Score bands: 75 and up excellent, 50 to 74 good, 25 to 49 poor, under 25 bad.</p>
        </div>
        <div>
          <h3>Claim checks</h3>
          <ul>
            <li>“Multigrain”, “atta”, “whole grain” when maida is the first ingredient, and how much grain there really is.</li>
            <li>“High protein” below FSSAI's bar of 20% of calories from protein.</li>
            <li>“No added sugar” with liquid glucose, maltodextrin, jaggery or juice concentrate.</li>
            <li>“Healthy”, “nutritious” or “for growth” on a pack with red labels.</li>
            <li>“Zero trans fat” with hydrogenated fat, “real fruit” at low fruit %, “natural” with synthetic colours, “pure” with a long list.</li>
          </ul>
          <h3>Where the data comes from</h3>
          <p>Sach keeps its own database. A barcode it doesn't know is looked up in Open Food Facts and saved. A product nobody has yet can be added by hand or from a label photo, which Claude reads; you check the numbers before saving.</p>
        </div>
      </div>
    </div>
  );
}
