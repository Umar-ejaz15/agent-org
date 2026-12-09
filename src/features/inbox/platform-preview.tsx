"use client";

import {
  Bookmark,
  Camera,
  ChevronLeft,
  Globe,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Repeat2,
  Send,
  Share2,
  ThumbsUp,
  Video,
} from "lucide-react";
import { FormattedMarkdown } from "@/components/markdown/formatted-markdown";
import { PLATFORM_NAME } from "@/lib/constants";
import { plain } from "@/lib/utils";
import type { ApprovalItem, Company, Connector } from "@/types/domain";

const SYSTEM_FONT = { fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' };

/** Displays either the actual finished Design PNG attached by Design-to-Social OR a crisp flat zero-gradient card. */
function VisualCard({ item, company, ratio }: { item: ApprovalItem; company: Company; ratio: string }) {
  const raw = item.visualCardData!;
  const realDesignSrc = raw.sourceDesignUrl || raw.imageUrl;

  if (realDesignSrc) {
    return (
      <div className="relative w-full overflow-hidden border-y border-line bg-[#f6f5f0]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={realDesignSrc}
          alt={plain(raw.headline)}
          className="block max-h-[540px] w-full object-contain bg-[#f6f5f0]"
        />
      </div>
    );
  }

  const card = { ...raw, headline: plain(raw.headline), subheadline: plain(raw.subheadline), badge: plain(raw.badge) };
  const accent = card.bgTo || company.brandColor || "#111113";
  return (
    <div
      className="@container relative w-full overflow-hidden bg-[#f6f5f0] text-[#111113]"
      style={{ aspectRatio: ratio }}
    >
      {/* Solid flat architectural left bar — strictly zero gradients */}
      <span aria-hidden className="absolute inset-y-0 left-0 w-[2.2cqw]" style={{ background: accent }} />
      <div className="absolute inset-0 flex flex-col justify-between p-[6cqw] pl-[8cqw] font-sans">
        <div className="flex items-center justify-between border-b border-[#111113] pb-[2cqw]">
          <span className="font-semibold text-[max(12px,2.8cqw)]">{company.name}</span>
          <span
            className="px-[2.2cqw] py-[0.8cqw] font-semibold text-white text-[max(11px,2.4cqw)]"
            style={{ background: accent }}
          >
            {card.badge}
          </span>
        </div>
        <div>
          <p className="line-clamp-4 font-semibold leading-[1.06] tracking-[-0.02em] text-[max(18px,7.2cqw)] break-words">
            {card.headline}
          </p>
          <p className="mt-[2cqw] line-clamp-2 text-[max(12px,3.2cqw)] leading-snug text-[#46464e]">
            {card.subheadline}
          </p>
        </div>
        <div className="flex items-center justify-between border-t border-[#d4d4d0] pt-[2cqw] text-[max(11px,2.4cqw)] text-[#52525b]">
          <span className="truncate">{company.tagline}</span>
          <span className="font-semibold" style={{ color: accent }}>
            {company.industry}
          </span>
        </div>
      </div>
    </div>
  );
}

function Avatar({ company, size = 44, ring }: { company: Company; size?: number; ring?: boolean }) {
  const inner = (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: company.brandColor, fontSize: size * 0.36 }}
    >
      {company.name.slice(0, 2).toUpperCase()}
    </span>
  );
  if (!ring) return inner;
  return (
    <span className="shrink-0 rounded-full border-2 border-[#111113] p-[2px]">
      {inner}
    </span>
  );
}

function Tags({ tags, color }: { tags: string[]; color: string }) {
  if (!tags.length) return null;
  return (
    <p className="mt-2 font-medium" style={{ color }}>
      {tags.join(" ")}
    </p>
  );
}

function ActionRow({ items, color }: { items: Array<[typeof Heart, string]>; color: string }) {
  return (
    <div className="flex justify-around border-t border-[#e4e6eb] py-1.5" style={{ color }} aria-hidden>
      {items.map(([Icon, label]) => (
        <span key={label} className="flex items-center gap-1.5 py-1.5 text-[13.5px] font-semibold">
          <Icon className="h-[18px] w-[18px]" />
          {label}
        </span>
      ))}
    </div>
  );
}

export function PlatformPreview({
  item,
  company,
  connector,
}: {
  item: ApprovalItem;
  company: Company;
  connector?: Connector;
}) {
  const handle = company.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const text = plain(item.content);
  const body = <p className="whitespace-pre-wrap break-words">{text}</p>;

  if (item.platform === "linkedin") {
    return (
      <div style={SYSTEM_FONT} className="w-full max-w-[552px] overflow-hidden rounded-lg border border-[#e0dfdc] bg-white text-[14.5px] leading-[1.45] text-[#191919]">
        <div className="flex items-center gap-3 p-3 pb-2">
          <Avatar company={company} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{company.name}</p>
            <p className="truncate text-[12.5px] text-[#666]">{company.tagline}</p>
            <p className="flex items-center gap-1 text-[12.5px] text-[#666]">
              Now <Globe className="h-3 w-3" />
            </p>
          </div>
          <MoreHorizontal className="h-5 w-5 self-start text-[#666]" aria-hidden />
        </div>
        <div className="px-4 pb-3">
          {body}
          <Tags tags={item.hashtags} color="#0a66c2" />
        </div>
        {item.visualCardData && <VisualCard item={item} company={company} ratio="1.91 / 1" />}
        <ActionRow color="#5e5e5e" items={[[ThumbsUp, "Like"], [MessageCircle, "Comment"], [Repeat2, "Repost"], [Send, "Send"]]} />
      </div>
    );
  }

  if (item.platform === "x") {
    const username = connector?.accountHandle?.replace(/^@/, "") || handle;
    return (
      <div style={SYSTEM_FONT} className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-[#cfd9de] bg-white p-4 text-[15px] leading-[1.4] text-[#0f1419]">
        <div className="flex items-start gap-3">
          <Avatar company={company} size={42} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-bold">{company.name}</span>
              <span className="truncate text-[14px] text-[#536471]">@{username} · Now</span>
            </div>
            <div className="mt-1.5">
              {body}
              <Tags tags={item.hashtags} color="#1d9bf0" />
            </div>
            {item.visualCardData && (
              <div className="mt-3 overflow-hidden rounded-xl border border-[#cfd9de]">
                <VisualCard item={item} company={company} ratio="16 / 9" />
              </div>
            )}
            <div className="mt-3 flex justify-between text-[#536471]" aria-hidden>
              <MessageCircle className="h-4 w-4" />
              <Repeat2 className="h-4 w-4" />
              <Heart className="h-4 w-4" />
              <Bookmark className="h-4 w-4" />
              <Share2 className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (item.platform === "instagram") {
    const username = connector?.accountHandle?.startsWith("@") ? connector.accountHandle.slice(1) : handle;
    return (
      <div style={SYSTEM_FONT} className="w-full max-w-[440px] overflow-hidden rounded-lg border border-[#dbdbdb] bg-white text-[14px] leading-[1.45] text-[#262626]">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <Avatar company={company} size={32} ring />
          <p className="min-w-0 flex-1 truncate font-semibold">{username}</p>
          <MoreHorizontal className="h-5 w-5" aria-hidden />
        </div>
        {item.visualCardData ? (
          <VisualCard item={item} company={company} ratio="1 / 1" />
        ) : (
          <div className="flex aspect-square flex-col items-center justify-center gap-2 bg-[#fafafa] text-[#737373]">
            <Camera className="h-10 w-10" />
            No design image attached
          </div>
        )}
        <div className="flex items-center gap-4 px-3 pt-3" aria-hidden>
          <Heart className="h-6 w-6" />
          <MessageCircle className="h-6 w-6" />
          <Send className="h-6 w-6" />
          <Bookmark className="ml-auto h-6 w-6" />
        </div>
        <div className="px-3 py-3">
          <p className="whitespace-pre-wrap break-words">
            <span className="mr-1.5 font-semibold">{username}</span>
            {text}
          </p>
          <Tags tags={item.hashtags} color="#00376b" />
        </div>
      </div>
    );
  }

  if (item.platform === "facebook") {
    return (
      <div style={SYSTEM_FONT} className="w-full max-w-[520px] overflow-hidden rounded-lg border border-[#dddfe2] bg-white text-[15px] leading-[1.4] text-[#050505]">
        <div className="flex items-center gap-2.5 p-3 pb-2">
          <Avatar company={company} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{company.name}</p>
            <p className="flex items-center gap-1 text-[13px] text-[#65676b]">
              Just now <Globe className="h-3 w-3" />
            </p>
          </div>
          <MoreHorizontal className="h-5 w-5 text-[#65676b]" aria-hidden />
        </div>
        <div className="px-3 pb-3">
          {body}
          <Tags tags={item.hashtags} color="#0064d1" />
        </div>
        {item.visualCardData && <VisualCard item={item} company={company} ratio="1.91 / 1" />}
        <ActionRow color="#65676b" items={[[ThumbsUp, "Like"], [MessageCircle, "Comment"], [Share2, "Share"]]} />
      </div>
    );
  }

  if (item.platform === "whatsapp") {
    return (
      <div style={SYSTEM_FONT} className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-[#cfd4d6] text-[14.5px] leading-[1.4] text-[#111b21]">
        <div className="flex items-center gap-2.5 bg-[#008069] px-2.5 py-2.5 text-white">
          <ChevronLeft className="h-5 w-5" aria-hidden />
          <Avatar company={company} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{company.name}</p>
            <p className="text-[12.5px] text-white/85">Business account</p>
          </div>
          <Video className="h-5 w-5" aria-hidden />
          <Phone className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-h-[380px] bg-[#efe7de] p-3">
          <p className="mx-auto mb-3 w-fit rounded-md bg-white px-3 py-1 text-[12.5px] text-[#54656f]">Today</p>
          <div className="w-[92%] rounded-lg rounded-tl-none bg-white p-1.5">
            {item.visualCardData && (
              <div className="mb-1.5 overflow-hidden rounded-md">
                <VisualCard item={item} company={company} ratio="1.91 / 1" />
              </div>
            )}
            <div className="px-1.5 pb-1">
              {body}
              <Tags tags={item.hashtags} color="#027eb5" />
              <p className="mt-0.5 text-right text-[12px] text-[#667781]">now</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[680px] rounded-xl border border-line bg-white p-6 sm:p-8">
      <p className="mb-4 border-b border-line pb-3 text-[13px] font-medium text-ink-3">
        {PLATFORM_NAME[item.platform]} by {item.agentName.replace(/\s*\(.*\)$/, "")}
      </p>
      <FormattedMarkdown content={item.content} />
    </div>
  );
}
