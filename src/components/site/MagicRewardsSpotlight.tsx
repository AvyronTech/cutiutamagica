import { storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Cake, MessageSquareText, Share2, Sparkles, UserRound } from "lucide-react";

type RewardActivity = {
  code: string;
  name: string;
  description: string;
  stars: number;
  periodLimit: number;
};

type MagicRewardsSpotlightProps = {
  program: Record<string, string | number | null> | null;
  activities: RewardActivity[];
};

const icons = {
  account_created: UserRound,
  review_approved: MessageSquareText,
  social_share: Share2,
  birthday_bonus: Cake,
} as const;

export function MagicRewardsSpotlight({ program, activities }: MagicRewardsSpotlightProps) {
  const highlights = ["account_created", "review_approved", "social_share", "birthday_bonus"]
    .map((code) => activities.find((activity) => activity.code === code))
    .filter((activity): activity is RewardActivity => Boolean(activity));
  const threshold = Number(program?.redemption_threshold ?? 5);
  const rewardLei = Number(program?.reward_bani ?? 500) / 100;

  return (
    <section className="landing-rewards" aria-labelledby="landing-rewards-title">
      <div className="landing-rewards__intro">
        <span className="landing-rewards__mark" aria-hidden>
          <Sparkles />
        </span>
        <div>
          <p className="scene-eyebrow">{storeText("Magic Rewards")}</p>
          <h2 id="landing-rewards-title">
            {storeText("Gesturile mici adună magie pentru următorul cadou.")}
          </h2>
          <p>
            {storeText("Creezi un cont și aduni stele. La ")}
            {storeText(threshold)}
            {storeText(" stele primești ")}
            {storeText(rewardLei)}
            {storeText(" lei pentru următoarea comandă.")}
          </p>
        </div>
      </div>
      <div
        className="landing-rewards__activities"
        aria-label={storeText("Activități Magic Rewards")}
      >
        {highlights.map((activity) => {
          const Icon = icons[activity.code as keyof typeof icons];
          return (
            <span key={activity.code}>
              {Icon ? <Icon aria-hidden /> : null}
              <strong>+{storeText(activity.stars)} ✦</strong>
              {storeText(activity.name)}
              {activity.code === "social_share" && activity.periodLimit > 0 ? (
                <small>
                  {storeText("max. ")}
                  {storeText(activity.periodLimit)}
                  {storeText("/zi")}
                </small>
              ) : null}
            </span>
          );
        })}
      </div>
      <div className="landing-rewards__actions">
        <Link className="magic-button" to="/magic-rewards">
          {storeText("Către Magic Star")}
          <ArrowUpRight aria-hidden />
        </Link>
        <Link to="/magic-rewards">{storeText("Vezi toate activitățile")}</Link>
      </div>
    </section>
  );
}
