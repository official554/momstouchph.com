<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VisitorVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_portal_renders_without_a_pre_login_verification_gate(): void
    {
        config(['portal.visitor_verification.site_key' => 'test-site-key']);
        $this->get('/')
            ->assertOk()
            ->assertDontSee('id="visitor-verification"', false)
            ->assertDontSee('challenges.cloudflare.com')
            ->assertDontSee('id="app" hidden', false)
            ->assertSee('<div id="app"></div>', false)
            ->assertSee('/assets/legacy/app.js?v=', false)
            ->assertSee('/assets/legacy/admin.js?v=', false);
    }

    public function test_portal_api_does_not_require_visitor_verification(): void
    {
        config(['portal.visitor_verification.site_key' => 'test-site-key']);
        $this->getJson('/portal/state')
            ->assertOk()
            ->assertJsonPath('user', null);
    }
}
