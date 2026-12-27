import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import Badge from "../../components/ui/badge/Badge";
import BookingModal from "../../components/PocketHealth/BookingModal";
import ConsultationModal from "../../components/PocketHealth/ConsultationModal";
import ReviewList from "../../components/PocketHealth/ReviewList";
import { useModal } from "../../hooks/useModal";
import { useAuthStore } from "../../store/authStore";
import { useActiveProfile } from "../../hooks/useActiveProfile";
import providersApi from "../../api/providersApi";
import reviewsApi from "../../api/reviewsApi";
import { categoryLabels, feeLabel } from "../../constants/providerCategories";
import { VISIT_TYPES, type VisitMode } from "../../constants/visitTypes";
import { discountLabel, feeFor, priceLabel } from "../../utils/rates";
import { ShootingStarIcon, VideoIcon, CalenderIcon } from "../../icons";
import { placeOf } from "../../constants/countries";
import type { Provider, Review } from "../../types/pocketHealth";
import type { ProviderRating } from "../../api/reviewsApi";

export default function ProviderDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();
  const { activeProfile: profile } = useActiveProfile();
  const bookingModal = useModal();
  const consultModal = useModal();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState<ProviderRating | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([providersApi.getById(id), reviewsApi.getByProvider(id), reviewsApi.getRating(id)])
      .then(([p, r, rt]) => {
        setProvider(p);
        setReviews(r);
        setRating(rt);
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Arriving from Find Providers with a purpose (?intent=book|consult) opens that flow straight away.
  const intent = searchParams.get("intent");
  // Captured once so it survives the intent params being cleared from the URL.
  const [initialVisit] = useState<"regular" | "review">(searchParams.get("visit") === "review" ? "review" : "regular");
  useEffect(() => {
    if (!provider || !intent) return;
    if (intent === "book") bookingModal.openModal();
    if (intent === "consult") consultModal.openModal();
    searchParams.delete("intent");
    searchParams.delete("visit");
    setSearchParams(searchParams, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, intent]);

  if (loading) return <p className="text-sm text-gray-500 dark:text-gray-400">Loading provider...</p>;
  if (!provider) return <p className="text-sm text-error-500">Provider not found.</p>;

  const canBook = user?.userCategory === "patient" || user?.userCategory === "admin";
  const price = priceLabel(provider);
  const discount = discountLabel(provider);
  /** e.g. "Regular · KES 900"; just "Regular" when the rate is on request. */
  const feeChips = (mode: VisitMode) =>
    VISIT_TYPES.map((t) => {
      const fee = feeFor(provider, mode, t.value);
      return fee != null ? `${t.label} · KES ${fee.toLocaleString()}` : t.label;
    });

  return (
    <>
      <PageMeta title={`${provider.providerName} | PocketHealth`} description="Provider profile and booking" />
      <PageBreadcrumb pageTitle="Provider Profile" />

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">{provider.providerName}</h1>
              {provider.isVerified && (
                <Badge color="success" size="sm">
                  Verified
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {provider.specialty ?? (provider.category ? categoryLabels[provider.category] ?? provider.category : null)}
            </p>
            <p className="mt-1 text-sm text-gray-400 dark:text-gray-500">
              {placeOf(provider)}
            </p>
            <div className="mt-2 flex items-center gap-1 text-sm text-gray-700 dark:text-gray-300">
              <ShootingStarIcon className="size-4 text-warning-500" />
              {rating && rating.totalReviews > 0
                ? `${rating.averageRating.toFixed(1)} (${rating.totalReviews} reviews)`
                : "No reviews yet"}
            </div>
          </div>

          {price && (
            <div className="text-right">
              <p className="text-xs text-gray-400 dark:text-gray-500">{feeLabel(provider.category)}</p>
              <p className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {price}
              </p>
              {discount && <p className="text-sm font-medium text-success-600">{discount}</p>}
            </div>
          )}
        </div>

        {canBook && (
          <div className="mt-6 border-t border-gray-100 pt-6 dark:border-gray-800">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ActionCard
                onClick={bookingModal.openModal}
                disabled={!provider.isAvailable}
                gradient="from-brand-500 to-indigo-600"
                glow="shadow-brand-500/30"
                icon={<CalenderIcon className="size-6" />}
                title="Book an appointment"
                subtitle="Pick a date and time that suits you"
                chips={["In-person", ...feeChips("in_person")]}
              />
              <ActionCard
                onClick={consultModal.openModal}
                disabled={!provider.isAvailable}
                gradient="from-emerald-500 to-teal-600"
                glow="shadow-emerald-500/30"
                icon={<VideoIcon className="size-6" />}
                title="Consult online now"
                subtitle="Video, audio or chat, no waiting for a slot"
                chips={["Virtual", ...feeChips("virtual")]}
                live={provider.isAvailable}
              />
            </div>
            {!provider.isAvailable && (
              <p className="mt-3 text-sm text-gray-400 dark:text-gray-500">
                This provider is not currently accepting appointments or consultations.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
        <h3 className="mb-4 text-base font-medium text-gray-800 dark:text-white/90">Reviews</h3>
        <ReviewList reviews={reviews} />
      </div>

      {/* Phones: keep both actions within thumb reach while scrolling reviews */}
      {canBook && provider.isAvailable && (
        <>
          <div className="h-20 sm:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t border-gray-200 bg-white/95 p-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95 sm:hidden">
            <button
              onClick={bookingModal.openModal}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/30 active:scale-[0.98]"
            >
              <CalenderIcon className="size-4" /> Book
            </button>
            <button
              onClick={consultModal.openModal}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30 active:scale-[0.98]"
            >
              <VideoIcon className="size-4" /> Consult now
            </button>
          </div>
        </>
      )}

      <BookingModal
        initialVisitType={initialVisit}
        isOpen={bookingModal.isOpen}
        onClose={bookingModal.closeModal}
        provider={provider}
        patientProfileId={profile?.profileId ?? null}
      />

      <ConsultationModal
        initialVisitType={initialVisit}
        isOpen={consultModal.isOpen}
        onClose={consultModal.closeModal}
        provider={provider}
        patientProfileId={profile?.profileId ?? null}
      />
    </>
  );
}

function ActionCard({
  onClick,
  disabled,
  gradient,
  glow,
  icon,
  title,
  subtitle,
  chips,
  live,
}: {
  onClick: () => void;
  disabled?: boolean;
  gradient: string;
  glow: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  chips: string[];
  live?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} p-5 text-left text-white shadow-lg ${glow} transition duration-200 hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0`}
    >
      {/* decorative glow */}
      <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 transition-transform duration-300 group-hover:scale-125" />
      <span className="pointer-events-none absolute -bottom-10 right-10 h-20 w-20 rounded-full bg-white/5" />

      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30 backdrop-blur-sm">
        {icon}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="flex items-center gap-2 text-lg font-semibold leading-tight">
          {title}
          {live && (
            <span className="relative flex h-2.5 w-2.5" title="Available now">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-sm text-white/85">{subtitle}</span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c} className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-medium">
              {c}
            </span>
          ))}
        </span>
      </span>
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg transition group-hover:translate-x-1 group-hover:bg-white group-hover:text-gray-800">
        →
      </span>
    </button>
  );
}
