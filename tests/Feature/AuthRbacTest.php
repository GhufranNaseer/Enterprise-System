<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthRbacTest extends TestCase
{
    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/employees')->assertRedirect('/login');
        $this->get('/leaves')->assertRedirect('/login');
        $this->get('/roles-permissions')->assertRedirect('/login');
    }

    public function test_login_page_renders(): void
    {
        $this->get('/login')->assertOk();
    }

    public function test_inactive_and_login_disabled_users_cannot_sign_in(): void
    {
        $inactive = User::create([
            'name' => 'Temp Inactive',
            'email' => 'temp-inactive-test@example.com',
            'password' => Hash::make('secret123'),
            'status' => 'inactive',
            'login_allowed' => true,
        ]);

        $disabled = User::create([
            'name' => 'Temp Disabled',
            'email' => 'temp-disabled-test@example.com',
            'password' => Hash::make('secret123'),
            'status' => 'active',
            'login_allowed' => false,
        ]);

        try {
            $this->post('/login', [
                'email' => $inactive->email,
                'password' => 'secret123',
            ])->assertSessionHasErrors('email');

            $this->post('/login', [
                'email' => $disabled->email,
                'password' => 'secret123',
            ])->assertSessionHasErrors('email');
        } finally {
            $inactive->delete();
            $disabled->delete();
        }
    }

    public function test_valid_user_can_login_and_logout(): void
    {
        $user = User::create([
            'name' => 'Temp Active',
            'email' => 'temp-active-test@example.com',
            'password' => Hash::make('secret123'),
            'status' => 'active',
            'login_allowed' => true,
        ]);

        try {
            $this->post('/login', [
                'email' => $user->email,
                'password' => 'secret123',
            ])->assertRedirect('/dashboard');

            $this->assertAuthenticatedAs($user);

            $this->post('/logout')->assertRedirect('/login');
            $this->assertGuest();
        } finally {
            $user->delete();
        }
    }
}
