import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Mail, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/config/constants";
import {
  registerRequestSchema,
  type RegisterRequest,
} from "@/lib/schemas/auth.schema";
import { useRegister } from "../hooks/useRegister";

export function RegisterForm() {
  const navigate = useNavigate();

  const form = useForm<RegisterRequest>({
    resolver: zodResolver(registerRequestSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirm_password: "",
      accept_terms: false as unknown as true,
    },
  });

  const registerMutation = useRegister({
    onSuccess: () => {
      navigate(ROUTES.home, { replace: true });
    },
  });

  const onSubmit = form.handleSubmit((data) => {
    const { confirm_password: _confirm, accept_terms: _accept, ...payload } = data;
    registerMutation.mutate(payload);
  });

  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Full name
        </label>
        <Input
          id="name"
          type="text"
          autoComplete="name"
          placeholder="Jane Doe"
          leftIcon={<User />}
          error={!!errors.name}
          {...register("name")}
        />
        {errors.name && (
          <p className="text-xs text-critical">{errors.name.message}</p>
        )}
      </div>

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
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          leftIcon={<Lock />}
          error={!!errors.password}
          {...register("password")}
        />
        {errors.password && (
          <p className="text-xs text-critical">{errors.password.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Must contain uppercase, lowercase, and a number.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="confirm_password" className="text-sm font-medium">
          Confirm password
        </label>
        <Input
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          leftIcon={<Lock />}
          error={!!errors.confirm_password}
          {...register("confirm_password")}
        />
        {errors.confirm_password && (
          <p className="text-xs text-critical">
            {errors.confirm_password.message}
          </p>
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-start gap-2">
          <input
            id="accept_terms"
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-input text-primary focus:ring-2 focus:ring-ring"
            {...register("accept_terms")}
          />
          <label
            htmlFor="accept_terms"
            className="text-sm text-muted-foreground"
          >
            I agree to the{" "}
            <Link to="/terms" className="text-primary hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>
          </label>
        </div>
        {errors.accept_terms && (
          <p className="text-xs text-critical">
            {errors.accept_terms.message}
          </p>
        )}
      </div>

      <Button
        type="submit"
        variant="hero"
        size="hero"
        className="w-full"
        loading={registerMutation.isPending}
      >
        Create account
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          to={ROUTES.login}
          className="font-medium text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}