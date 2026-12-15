import type { UserInfo } from "@/types/game";
import { alovaInstance } from "./client";

export interface LoginResponse {
  token: string;
  user: UserInfo;
}

export const registerUser = (payload: { username: string; displayName?: string; password: string }) =>
  alovaInstance.Post<UserInfo>("/auth/register", payload);

export const loginUser = (payload: { username: string; password: string }) =>
  alovaInstance.Post<LoginResponse>("/auth/login", payload);

export const fetchProfile = () => alovaInstance.Get<UserInfo>("/auth/profile");

export const updateProfile = (displayName: string) =>
  alovaInstance.Patch<UserInfo>("/auth/profile", { displayName });

export const changePassword = (currentPassword: string, newPassword: string) =>
  alovaInstance.Put<{ message: string }>("/auth/password", { currentPassword, newPassword });
