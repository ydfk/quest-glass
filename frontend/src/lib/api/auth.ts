import type { UserInfo } from "@/types/game";
import { alovaInstance } from "./client";

export interface LoginResponse {
  token: string;
  user: UserInfo;
}

export interface CaptchaChallenge {
  id: string;
  imageDataUrl: string;
  expiresInSeconds: number;
}

export interface AuthChallengePayload {
  captchaId?: string;
  captchaCode?: string;
  turnstileToken?: string;
}

export const fetchAuthCaptcha = () => alovaInstance.Get<CaptchaChallenge>("/auth/captcha");

export const registerUser = (
  payload: { username: string; displayName?: string; password: string } & AuthChallengePayload
) => alovaInstance.Post<UserInfo>("/auth/register", payload);

export const loginUser = (
  payload: { username: string; password: string } & AuthChallengePayload
) => alovaInstance.Post<LoginResponse>("/auth/login", payload);

export const fetchProfile = () => alovaInstance.Get<UserInfo>("/auth/profile");

export const updateProfile = (displayName: string) =>
  alovaInstance.Patch<UserInfo>("/auth/profile", { displayName });

export const changePassword = (currentPassword: string, newPassword: string) =>
  alovaInstance.Put<{ message: string }>("/auth/password", { currentPassword, newPassword });
