"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { RegistrationSuccess } from "@/components/forms/registration-success";
import { PHOTO_ALLOWED_MIME, PHOTO_PICK_MAX_BYTES } from "@/lib/constants";
import { shrinkImage } from "@/lib/image-client";
import { cn, formatTaka } from "@/lib/utils";
import type { RegisterResult } from "@/modules/registration/registration.types";
import {
  registrationSchema,
  type RegistrationData,
  type RegistrationInput,
} from "@/modules/registration/registration.validation";
import { registerAction } from "@/server/actions/registration.actions";

type Props = { feePerPerson: number; maxGuests: number };

type FieldName = "name" | "batch" | "department" | "phone" | "email" | "guestCount";

const inputClass =
  "w-full rounded-lg border border-[#dfe3e9] bg-white px-3 py-3 text-ink outline-none transition focus:border-[#c6a45e] focus:ring-3 focus:ring-gold/15 aria-invalid:border-red-400";

export function RegistrationForm({ feePerPerson, maxGuests }: Props) {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ result: Extract<RegisterResult, { ok: true }>; phone: string } | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<RegistrationInput, unknown, RegistrationData>({
    resolver: zodResolver(registrationSchema),
    defaultValues: { name: "", batch: "", department: "", phone: "", email: "", guestCount: "1", website: "" },
  });

  const guestCount = Number(watch("guestCount")) || 1;

  // Release the preview object URL when it changes or the form unmounts
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  async function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setPhoto(null);
      setPhotoPreview(null);
      return;
    }
    if (!(PHOTO_ALLOWED_MIME as readonly string[]).includes(file.type)) {
      setPhotoError("শুধু JPG, PNG বা WebP ছবি দিন");
      e.target.value = "";
      return;
    }
    if (file.size > PHOTO_PICK_MAX_BYTES) {
      setPhotoError("ছবিটি অনেক বড় (সর্বোচ্চ 15 MB)");
      e.target.value = "";
      return;
    }
    try {
      const small = await shrinkImage(file);
      setPhoto(small);
      setPhotoPreview(URL.createObjectURL(small));
    } catch {
      setPhotoError("ছবিটি পড়া যাচ্ছে না — অন্য একটি ছবি দিন");
      e.target.value = "";
    }
  }

  function onValid(data: RegistrationData) {
    setFormError(null);
    const fd = new FormData();
    fd.set("name", data.name);
    fd.set("batch", data.batch);
    fd.set("department", data.department);
    fd.set("phone", data.phone);
    fd.set("email", data.email ?? "");
    fd.set("guestCount", String(data.guestCount));
    fd.set("website", data.website ?? "");
    if (photo) fd.set("photo", photo);

    startTransition(async () => {
      try {
        const result = await registerAction(fd);
        if (result.ok) {
          setSuccess({ result, phone: data.phone });
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        setFormError(result.error);
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field === "photo") setPhotoError(message);
          else setError(field as FieldName, { type: "server", message });
        }
      } catch {
        setFormError("সার্ভারের সঙ্গে যোগাযোগ করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
      }
    });
  }

  if (success) return <RegistrationSuccess result={success.result} phone={success.phone} />;

  const field = (name: FieldName) => ({
    id: `reg-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `reg-${name}-error` : undefined,
    className: inputClass,
  });

  const errorText = (name: FieldName) =>
    errors[name]?.message ? (
      <span id={`reg-${name}-error`} role="alert" className="text-xs font-semibold text-red-600">
        {errors[name]?.message}
      </span>
    ) : null;

  const label = (name: FieldName, text: string, required = true) => (
    <label htmlFor={`reg-${name}`} className="text-xs font-extrabold text-[#46536a]">
      {text} {required ? <span className="text-red-500">*</span> : null}
    </label>
  );

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      className="rounded-2xl border border-line bg-white p-5 shadow-[0_12px_40px_rgba(20,35,60,.045)] sm:p-8"
    >
      <h2 className="text-xl font-bold text-navy">Registration Form</h2>
      <p className="mb-6 mt-1 text-sm text-muted">আপনার সঠিক তথ্য দিয়ে ফর্মটি পূরণ করুন।</p>

      {formError ? (
        <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          {label("name", "Full Name")}
          <input {...field("name")} {...register("name")} autoComplete="name" placeholder="আপনার পূর্ণ নাম" />
          {errorText("name")}
        </div>
        <div className="flex flex-col gap-1.5">
          {label("batch", "Batch / Session")}
          <input {...field("batch")} {...register("batch")} placeholder="যেমন: 2015-16" />
          {errorText("batch")}
        </div>
        <div className="flex flex-col gap-1.5">
          {label("department", "Department")}
          <input {...field("department")} {...register("department")} placeholder="আপনার বিভাগ" />
          {errorText("department")}
        </div>
        <div className="flex flex-col gap-1.5">
          {label("phone", "Mobile Number")}
          <input
            {...field("phone")}
            {...register("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
          />
          {errorText("phone")}
        </div>
        <div className="flex flex-col gap-1.5">
          {label("email", "Email Address", false)}
          <input
            {...field("email")}
            {...register("email")}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
          {errorText("email")}
        </div>
        <div className="flex flex-col gap-1.5">
          {label("guestCount", "Number of People")}
          <select {...field("guestCount")} {...register("guestCount")}>
            {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                নিজেসহ {n} জন
              </option>
            ))}
          </select>
          {errorText("guestCount")}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="reg-photo" className="text-xs font-extrabold text-[#46536a]">
            Upload Your Photo
          </label>
          <div className="flex items-center gap-4">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-gold/60 bg-cream">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not optimisable
                <img src={photoPreview} alt="Selected photo preview" className="size-full object-cover" />
              ) : (
                <span className="text-2xl" aria-hidden>
                  👤
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                id="reg-photo"
                type="file"
                accept={PHOTO_ALLOWED_MIME.join(",")}
                onChange={onPhotoChange}
                aria-invalid={photoError ? true : undefined}
                aria-describedby="reg-photo-hint"
                className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-4 file:py-2 file:text-sm file:font-bold file:text-white hover:file:bg-navy-2"
              />
              <span id="reg-photo-hint" className="mt-1 block text-[11px] text-[#8a94a5]">
                JPG, PNG বা WebP। এটি আপনার Photo Card-এ দেখানো হবে (ঐচ্ছিক)।
              </span>
              {photoError ? (
                <span role="alert" className="text-xs font-semibold text-red-600">
                  {photoError}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Honeypot — hidden from people, bots tend to fill it */}
        <div className="absolute -left-[9999px] h-0 overflow-hidden" aria-hidden>
          <label htmlFor="reg-website">Website</label>
          <input id="reg-website" tabIndex={-1} autoComplete="off" {...register("website")} />
        </div>

        <div className="flex flex-col gap-4 rounded-xl bg-cream p-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted">
            মোট ফি ({formatTaka(feePerPerson)} × {guestCount} জন)
            <div className="text-2xl font-extrabold text-navy">{formatTaka(feePerPerson * guestCount)}</div>
          </div>
          <button
            type="submit"
            disabled={isPending}
            className={cn(
              "rounded-lg bg-gold px-6 py-3 text-sm font-extrabold text-navy transition hover:bg-gold-light",
              isPending && "cursor-wait opacity-70",
            )}
          >
            {isPending ? "Submitting…" : "Submit Registration →"}
          </button>
        </div>
      </div>
    </form>
  );
}
