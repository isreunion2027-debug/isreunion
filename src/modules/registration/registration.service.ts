import "server-only";
import { logger } from "@/lib/logger";
import { generateRegistrationCode } from "@/lib/security";
import { InvalidImageError, processRegistrationPhoto } from "@/server/services/image.service";
import { deletePhoto, savePhoto } from "@/server/services/storage.service";
import {
  DuplicatePhoneError,
  createRegistration,
  getRegistrationSettings,
  hasActiveRegistration,
  isUniqueViolation,
} from "./registration.repository";
import { RegistrationError } from "./registration.types";
import type { RegistrationData } from "./registration.validation";

const DUPLICATE_MESSAGE =
  "এই মোবাইল নম্বরে আগেই একটি রেজিস্ট্রেশন আছে। স্ট্যাটাস দেখতে Registration Code ব্যবহার করুন, অথবা আয়োজকদের সঙ্গে যোগাযোগ করুন।";

/**
 * Register a member.
 * Business rules enforced here (never trusted from the client):
 * - registration must be open and before the deadline
 * - guest count within the admin's limit
 * - fee and total are taken from the database settings
 * - one active registration per phone number
 */
export async function registerMember(input: RegistrationData, photo: File | null) {
  const settings = await getRegistrationSettings();
  if (!settings) throw new Error("Event settings missing");

  if (!settings.registrationOpen || (settings.registrationDeadline && settings.registrationDeadline < new Date())) {
    throw new RegistrationError("রেজিস্ট্রেশন এখন বন্ধ আছে।");
  }
  if (input.guestCount > settings.maxGuests) {
    throw new RegistrationError(`নিজেসহ সর্বোচ্চ ${settings.maxGuests} জন রেজিস্ট্রেশন করা যাবে।`, "guestCount");
  }

  // Cheap early check before doing any image work (the authoritative check runs under a lock below)
  if (await hasActiveRegistration(input.phone)) {
    throw new RegistrationError(DUPLICATE_MESSAGE, "phone");
  }

  let photoPath: string | undefined;
  if (photo) {
    try {
      const webp = await processRegistrationPhoto(photo);
      photoPath = await savePhoto(webp);
    } catch (error) {
      if (error instanceof InvalidImageError) throw new RegistrationError(error.message, "photo");
      throw error;
    }
  }

  const totalAmount = settings.feePerPerson * input.guestCount;

  try {
    // Retry only on the (astronomically rare) registration-code collision
    for (let attempt = 1; ; attempt++) {
      try {
        return await createRegistration({
          registrationCode: generateRegistrationCode(),
          name: input.name,
          batch: input.batch,
          department: input.department,
          phone: input.phone,
          email: input.email,
          guestCount: input.guestCount,
          feePerPerson: settings.feePerPerson,
          totalAmount,
          photoPath,
        });
      } catch (error) {
        if (attempt < 5 && isUniqueViolation(error, "registrationCode")) continue;
        throw error;
      }
    }
  } catch (error) {
    if (photoPath) {
      await deletePhoto(photoPath).catch((e) =>
        logger.warn("orphan photo cleanup failed", { photoPath, error: String(e) }),
      );
    }
    if (error instanceof DuplicatePhoneError) throw new RegistrationError(DUPLICATE_MESSAGE, "phone");
    throw error;
  }
}
