"use client";

import Link from "next/link";
import { ArrowRight, Award, Briefcase, Check, FileCheck, GraduationCap, LifeBuoy, Medal, Monitor, Package, School } from "lucide-react";
import { GRADUATE_PLANS_ENABLED } from "@/lib/config/features";
import { site } from "@/lib/config/site";
import {
  PLAN_CATEGORY_INFO,
  allFeatures,
  describeInstalments,
  formatNaira,
  isStarterPackage,
  sharedFeatures,
  tierLabel,
} from "@/lib/landing/plans";
import { withPlanIntent } from "@/lib/plan-intent";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";
import { useTabs } from "./useTabs";

const TAB_ICONS = { online: Monitor, siwes: Briefcase, "post-secondary": School, graduate: GraduationCap } as const;
const EVERY_ICONS = [Award, LifeBuoy, Package, FileCheck];

const clean = (f: string) => f.replace(/\.$/, "");

export function Plans() {
  const { selected, tabProps } = useTabs(PLAN_CATEGORY_INFO.length);

  return (
    <section className={cx("band", "alt")} id="plans">
      <div className={cx("wrap")}>
        <div className={cx("thead")} data-reveal>
          <Eyebrow>Professional certification plans</Eyebrow>
          <h2>
            Choose <span>your plan</span>
          </h2>
          <p>
            Pick the payment plan that fits you:{" "}
            {GRADUATE_PLANS_ENABLED
              ? "online classes, IT & SIWES placement, post secondary or graduate."
              : "online classes, IT & SIWES placement or post secondary."}{" "}
            Every plan includes a year of support after training and an exit package.
          </p>
        </div>

        <div className={cx("ptabs")} role="tablist" aria-label="Payment plans" data-count={PLAN_CATEGORY_INFO.length}>
          {PLAN_CATEGORY_INFO.map((info, i) => {
            const Icon = TAB_ICONS[info.category];
            return (
              <button
                key={info.category}
                id={`tab-${info.category}`}
                aria-controls={`pp-${info.category}`}
                className={cx("ptab")}
                {...tabProps(i)}
              >
                <Icon size={18} aria-hidden />
                {info.tabLabel}
              </button>
            );
          })}
        </div>

        {PLAN_CATEGORY_INFO.map((info, i) => {
          const shared = sharedFeatures(info);
          const features = allFeatures(info);
          return (
            <div
              key={info.category}
              className={cx("ppanel")}
              role="tabpanel"
              id={`pp-${info.category}`}
              aria-labelledby={`tab-${info.category}`}
              hidden={selected !== i}
            >
              <div className={cx("plans")}>
                {info.plans.map(({ tier, config }) => {
                  const best = config.features.some(isStarterPackage);
                  const naira = formatNaira(config.amount);
                  return (
                    <div key={tier} className={cx("plan", tier, best && "best")}>
                      <div className={cx("phd")}>
                        <div className={cx("ptop")}>
                          <span className={cx("medal")}>
                            <Medal size={22} aria-hidden />
                          </span>
                          {best && (
                            <span className={cx("badge")}>
                              <GraduationCap size={13} aria-hidden />
                              {/* One of the two shows, by card width (landing.module.css) */}
                              <span className={cx("bfull")}>Includes starter package</span>
                              <span className={cx("bshort")}>Starter package</span>
                            </span>
                          )}
                        </div>
                        <h3>{config.name}</h3>
                        <div className={cx("price")}>
                          <span className={cx("cur")}>₦</span>
                          {naira}
                          <small>.00</small>
                        </div>
                        <p className={cx("pnote")}>{info.feeNote}</p>
                        <p className={cx("pnote")} style={{ fontWeight: 500, marginTop: 2 }}>
                          {describeInstalments(config)}
                        </p>
                      </div>
                      <div className={cx("pbody")}>
                        <h4>{"What's included"}</h4>
                        <ul>
                          {config.features.map((f) => (
                            <li key={f} className={cx(isStarterPackage(f) && "hl")}>
                              <span className={cx("ck")}>
                                <Check size={13} strokeWidth={3} />
                              </span>
                              {clean(f)}
                            </li>
                          ))}
                        </ul>
                        <Link
                          className={cx("btn", best ? "primary" : "ghost")}
                          href={withPlanIntent("/register", { plan: tier, category: info.category })}
                        >
                          Register for {tierLabel(tier)} <ArrowRight size={18} />
                        </Link>
                        <p className={cx("help")}>
                          Questions?{" "}
                          <a href={site.whatsapp.askUrl} target="_blank" rel="noopener noreferrer">
                            Ask on WhatsApp
                          </a>{" "}
                          or call {site.phone}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {info.category === "online" ? (
                <div className={cx("every")} data-reveal>
                  <b>
                    Included in
                    <br />
                    every plan
                  </b>
                  {[...shared.map(clean), "Certificate for each module"].slice(0, 4).map((f, k) => {
                    const Icon = EVERY_ICONS[k % EVERY_ICONS.length];
                    return (
                      <div key={f}>
                        <span className={cx("i")}>
                          <Icon size={20} aria-hidden />
                        </span>
                        {f}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className={cx("pnote")} style={{ textAlign: "center", marginTop: 22 }}>
                  {info.footnote}
                </p>
              )}

              <details className={cx("compare")}>
                <summary>Compare plans side by side</summary>
                <div className={cx("scroll")} style={{ overflowX: "auto" }}>
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Feature</th>
                        {info.plans.map(({ tier }) => (
                          <th scope="col" key={tier}>
                            {tierLabel(tier)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Price</td>
                        {info.plans.map(({ tier, config }) => (
                          <td key={tier}>
                            <b>₦{formatNaira(config.amount)}</b>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td>Payment</td>
                        {info.plans.map(({ tier, config }) => (
                          <td key={tier}>{describeInstalments(config)}</td>
                        ))}
                      </tr>
                      {features.map((f) => (
                        <tr key={f}>
                          <td>{clean(f)}</td>
                          {info.plans.map(({ tier, config }) => (
                            <td key={tier}>
                              {config.features.includes(f) ? (
                                <Check size={18} strokeWidth={2.6} aria-label="Included" />
                              ) : (
                                <span className={cx("no")} aria-label="Not included">
                                  —
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          );
        })}
      </div>
    </section>
  );
}
