<?php

namespace App\Modules\HR\Appreciations\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AppreciationController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $awardId = $request->input('award_id', 'all');

        $query = DB::table('appreciations')
            ->join('awards', 'awards.id', '=', 'appreciations.award_id')
            ->join('users', 'users.id', '=', 'appreciations.award_to')
            ->select(
                'appreciations.id',
                'appreciations.award_id',
                'appreciations.award_to',
                'appreciations.award_date',
                'appreciations.summary',
                'awards.title as award_title',
                'awards.color_code',
                'users.name as employee_name',
                'users.email as employee_email',
                'users.image as employee_image'
            )
            ->orderByDesc('appreciations.award_date')
            ->orderByDesc('appreciations.id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('users.name', 'like', "%{$search}%")
                    ->orWhere('awards.title', 'like', "%{$search}%")
                    ->orWhere('appreciations.summary', 'like', "%{$search}%");
            });
        }

        if ($awardId !== 'all' && is_numeric($awardId)) {
            $query->where('appreciations.award_id', (int) $awardId);
        }

        $appreciations = $query->paginate(25)->withQueryString();
        $awards = DB::table('awards')->orderBy('title')->get();

        $user = $request->user();

        return Inertia::render('HR/Appreciations/Index', [
            'appreciations' => $appreciations,
            'awards' => $awards,
            'kpis' => [
                'total' => DB::table('appreciations')->count(),
                'awards' => $awards->count(),
                'thisMonth' => DB::table('appreciations')->whereMonth('award_date', now()->month)->whereYear('award_date', now()->year)->count(),
            ],
            'filters' => compact('search', 'awardId'),
            'can' => [
                'add' => $user->can('add_appreciation') || $user->hasRole('admin'),
                'delete' => $user->can('delete_appreciation') || $user->hasRole('admin'),
            ],
            'options' => fn () => [
                'employees' => User::where('status', 'active')->where('is_employee', true)->orderBy('name')->get(['id', 'name', 'email', 'image']),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'award_id' => ['required', 'integer', 'exists:awards,id'],
            'award_to' => ['required', 'integer', 'exists:users,id'],
            'award_date' => ['required', 'date'],
            'summary' => ['nullable', 'string', 'max:2000'],
        ]);

        $id = DB::table('appreciations')->insertGetId([
            'award_id' => $data['award_id'],
            'award_to' => $data['award_to'],
            'award_date' => $data['award_date'],
            'summary' => $data['summary'] ?? null,
            'added_by' => $request->user()?->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $award = DB::table('awards')->find($data['award_id']);
        if (class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                [(int) $data['award_to']],
                'New Appreciation Award',
                'You received "' . ($award?->title ?? 'Appreciation') . '" on ' . $data['award_date'] . '.',
                '/appreciations'
            );
        }

        return back()->with('success', "Appreciation #{$id} awarded.");
    }

    public function destroy(int $id): RedirectResponse
    {
        DB::table('appreciations')->where('id', $id)->delete();
        return back()->with('success', 'Appreciation deleted.');
    }

    public function storeAward(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'summary' => ['nullable', 'string', 'max:1000'],
            'color_code' => ['nullable', 'string', 'max:30'],
        ]);

        DB::table('awards')->insert([
            'title' => $data['title'],
            'summary' => $data['summary'] ?? null,
            'color_code' => $data['color_code'] ?: '#3b82f6',
            'status' => 'active',
            'icon' => 'award',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('success', 'Award type created.');
    }

    public function destroyAward(int $id): RedirectResponse
    {
        DB::table('awards')->where('id', $id)->delete();
        return back()->with('success', 'Award type deleted.');
    }
}
