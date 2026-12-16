import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/config/constants";
import {
  loginRequestSchema,
  type LoginRequest,
} from "@/lib/schemas/auth.schema";
import { useLogin } from "../hooks/useLogin";

interface LocationState {
  from?: { pathname: string };
}

export function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const redirectTo = state?.from?.pathname ?? ROUTES.home;

  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: false,
    },
  });

  const login = useLogin({
    onSuccess: () => {
      navigate(redirectTo, { replace: true });
    },
  });

  const onSubmit = form.handleSubmit((data) => {
    login.mutate(data);
  });

  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<Mail />}
          error={!!errors.email}
          {...register("email")}
        />
        {errors.email && (
          <p className="text-xs text-critical">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <Link
            to="/forgot-password"
            className="text-xs text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          leftIcon={<Lock />}
          error={!!errors.password}
          {...register("password")}
        />
        {errors.password && (
          <p className="text-xs text-critical">{errors.password.message}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <input
          id="remember"
          type="checkbox"
          className="h-4 w-4 rounded border-input text-primary focus:ring-2 focus:ring-ring"
          {...register("remember")}
        />
        <label htmlFor="remember" className="text-sm text-muted-foreground">
          Remember me for 30 days
        </label>
      </div>

      <Button
        type="submit"
        variant="hero"
        size="hero"
        className="w-full"
        loading={login.isPending}
      >
        Sign in
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          to={ROUTES.register}
          className="font-medium text-primary hover:underline"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}